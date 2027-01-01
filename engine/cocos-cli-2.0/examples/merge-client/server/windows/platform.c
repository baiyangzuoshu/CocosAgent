#define WIN32_LEAN_AND_MEAN
#include <windows.h>
#include <bcrypt.h>
#include <lua.h>
#include <lauxlib.h>

// Keep session secrets separate from gameplay randomness.
static int random_bytes(lua_State *L) {
    unsigned char bytes[32];
    if (BCryptGenRandom(NULL, bytes, sizeof bytes, BCRYPT_USE_SYSTEM_PREFERRED_RNG) != 0)
        return luaL_error(L, "BCryptGenRandom failed");
    lua_pushlstring(L, (const char *)bytes, sizeof bytes);
    return 1;
}

static int replace(lua_State *L) {
    const char *tmp = luaL_checkstring(L, 1);
    const char *path = luaL_checkstring(L, 2);
    // A short-lived reader (e.g. the indexer) can hold the previous file
    // without FILE_SHARE_DELETE. Retry only the rename, never the game action.
    for (int attempt = 0; ; ++attempt) {
        if (MoveFileExA(tmp, path, MOVEFILE_REPLACE_EXISTING | MOVEFILE_WRITE_THROUGH))
            break;
        DWORD code = GetLastError();
        if (attempt == 6 || (code != ERROR_SHARING_VIOLATION &&
                code != ERROR_ACCESS_DENIED && code != ERROR_LOCK_VIOLATION))
            return luaL_error(L, "Cannot replace save (Win32 %d)", (int)code);
        Sleep(2u << attempt);
    }
    lua_pushboolean(L, 1);
    return 1;
}

int luaopen_platform(lua_State *L) {
    const luaL_Reg api[] = {
        {"random_bytes", random_bytes}, {"replace", replace}, {NULL, NULL}
    };
    luaL_newlib(L, api);
    return 1;
}
