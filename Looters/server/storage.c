/* Lua module. The game service owns its connection, other actors never open it.
 * All user data is bound to SQL parameters. No extension loading or SQL over HTTP. */
#include <stdint.h>
#include <string.h>
#include <lua.h>
#include <lauxlib.h>
#ifdef _WIN32
#define WIN32_LEAN_AND_MEAN
#include <windows.h>
#include <bcrypt.h>
#include <winsqlite/winsqlite3.h>
#else
#include <sqlite3.h>
#include <openssl/rand.h>
#include <openssl/evp.h>
#endif

static void hex(char *out, const unsigned char *input, size_t n) {
    const char *digits = "0123456789abcdef";
    for (size_t i=0; i<n; ++i) {
        out[i*2]=digits[input[i] >> 4];
        out[i*2+1]=digits[input[i] & 15];
    }
}

static int token(lua_State *L) {
    unsigned char data[32];
    char buf[64];
#ifdef _WIN32
    if (BCryptGenRandom(NULL, data, sizeof data, BCRYPT_USE_SYSTEM_PREFERRED_RNG) < 0)
#else
    if (RAND_bytes(data, sizeof data) != 1)
#endif
        return luaL_error(L,"system RNG unavailable");
    hex(buf,data,sizeof data);
    lua_pushlstring(L,buf,sizeof buf);
    return 1;
}

static int password(lua_State *L) {
    size_t n,s;
    const char *pass=luaL_checklstring(L,1,&n);
    const char *salt=luaL_checklstring(L,2,&s);
    const int rounds=600000;
    unsigned char key[32];
    char encoded[64];
    luaL_argcheck(L,n<=128 && s==64,1,"incorrect input size");
#ifdef _WIN32
    BCRYPT_ALG_HANDLE alg;
    if (BCryptOpenAlgorithmProvider(&alg,BCRYPT_SHA256_ALGORITHM,NULL,BCRYPT_ALG_HANDLE_HMAC_FLAG)<0)
        return luaL_error(L,"SHA256 unavailable");
    NTSTATUS status=BCryptDeriveKeyPBKDF2(alg,(PUCHAR)pass,(ULONG)n,(PUCHAR)salt,(ULONG)s,rounds,key,sizeof key,0);
    BCryptCloseAlgorithmProvider(alg,0);
    if (status < 0)
#else
    if (PKCS5_PBKDF2_HMAC(pass,(int)n,(const unsigned char *)salt,(int)s,rounds,EVP_sha256(),sizeof key,key)!=1)
#endif
        return luaL_error(L,"key derivation failed");
    hex(encoded,key,sizeof key);
    if (lua_gettop(L)==2) {
        lua_pushlstring(L,encoded,sizeof encoded);
    } else {
        size_t len;
        const char *expected=luaL_checklstring(L,3,&len);
        volatile unsigned diff=0;
        if (len==sizeof encoded)
            for(size_t i=0;i<len;++i) diff|=expected[i]^encoded[i];
        lua_pushboolean(L,len==sizeof encoded && diff==0);
    }
    return 1;
}

static int close_db(lua_State *L) {
    sqlite3 **db=luaL_checkudata(L,1,"loot.db");
    if (*db) sqlite3_close_v2(*db);
    *db=NULL;
    return 0;
}

static int query(lua_State *L) {
    sqlite3 *db=*(sqlite3 **)luaL_checkudata(L,1,"loot.db");
    const char *sql=luaL_checkstring(L,2);
    sqlite3_stmt *stmt=NULL;
    int rc=sqlite3_prepare_v2(db,sql,-1,&stmt,NULL);
    if (rc!=SQLITE_OK) goto failed;
    int argc=lua_gettop(L)-2;
    if (!stmt || argc!=sqlite3_bind_parameter_count(stmt)) {rc=SQLITE_MISUSE; goto failed;}
    for(int i=1;i<=argc;++i) {
        int j=i+2;
        if (lua_isnil(L,j)) rc=sqlite3_bind_null(stmt,i);
        else if (lua_isinteger(L,j)) rc=sqlite3_bind_int64(stmt,i,lua_tointeger(L,j));
        else if (lua_type(L,j)==LUA_TSTRING) {
            size_t len;
            const char *v=lua_tolstring(L,j,&len);
            rc=sqlite3_bind_text(stmt,i,v,(int)len,SQLITE_TRANSIENT);
        } else rc=SQLITE_MISMATCH;
        if (rc!=SQLITE_OK) goto failed;
    }
    lua_newtable(L);
    int row=0;
    while ((rc=sqlite3_step(stmt))==SQLITE_ROW) {
        lua_newtable(L);
        for (int i=0;i<sqlite3_column_count(stmt);++i) {
            switch (sqlite3_column_type(stmt,i)) {
            case SQLITE_NULL: continue;
            case SQLITE_INTEGER: lua_pushinteger(L,sqlite3_column_int64(stmt,i)); break;
            default: {
                const char *v=(const char*)sqlite3_column_text(stmt,i);
                lua_pushlstring(L,v,sqlite3_column_bytes(stmt,i));
            }}
            lua_setfield(L,-2,sqlite3_column_name(stmt,i));
        }
        lua_rawseti(L,-2,++row);
    }
    if (rc!=SQLITE_DONE) goto failed;
    sqlite3_finalize(stmt);
    lua_pushinteger(L,sqlite3_changes(db));
    lua_pushinteger(L,sqlite3_last_insert_rowid(db));
    return 3;
failed:
    sqlite3_finalize(stmt);
    return luaL_error(L,"sqlite error %d",rc);
}

static int open_db(lua_State *L) {
    const char *name=luaL_checkstring(L,1);
    sqlite3 **db=lua_newuserdatauv(L,sizeof *db,0);
    *db=NULL;
    luaL_setmetatable(L,"loot.db");
    if (sqlite3_open_v2(name,db,SQLITE_OPEN_READWRITE|SQLITE_OPEN_CREATE|SQLITE_OPEN_FULLMUTEX,NULL)!=SQLITE_OK)
        return luaL_error(L,"cannot open game database");
    sqlite3_busy_timeout(*db,1500);
    return 1;
}

int luaopen_storage(lua_State *L) {
    luaL_newmetatable(L,"loot.db");
    lua_pushcfunction(L,close_db); lua_setfield(L,-2,"__gc");
    lua_pushcfunction(L,query); lua_setfield(L,-2,"__call");
    lua_pop(L,1);
    const luaL_Reg api[]={{"open",open_db},{"token",token},{"password",password},{NULL,NULL}};
    luaL_newlib(L,api);
    return 1;
}
