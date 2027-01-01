"""Build the copied Skynet sources with VS 2022. Only write to server/.build."""
import os, re, shutil, subprocess, sys
from pathlib import Path

here = Path(__file__).resolve().parent
server = here.parent
root = server.parents[1] / 'skynet'
out = server / '.build'
out.mkdir(exist_ok=True)
src = out / 'src'
src.mkdir(exist_ok=True)
if not shutil.which('cl.exe'):
    finder = Path(os.environ['ProgramFiles(x86)']) / 'Microsoft Visual Studio/Installer/vswhere.exe'
    vs = subprocess.check_output([str(finder), '-latest', '-products', '*', '-requires',
        'Microsoft.VisualStudio.Component.VC.Tools.x86.x64', '-property', 'installationPath'], text=True).strip()
    tools = Path(vs) / 'VC/Auxiliary/Build/vcvars64.bat'
    if not vs or not tools.is_file():
        sys.exit('Use an x64 VS 2022 developer console')
    env = subprocess.check_output(f'cmd.exe /d /c call "{tools}" >nul && set', text=True)
    os.environ.update(dict(line.split('=',1) for line in env.splitlines() if '=' in line and not line.startswith('=')))

def run(tool, *args):
    p = subprocess.run([tool,*map(str,args)], cwd=out, capture_output=True)
    if p.returncode:
        for line in (p.stdout+p.stderr).splitlines():
            if b'warning C' not in line and b' note:' not in line: sys.stdout.buffer.write(line+b'\n')
        sys.exit(p.returncode)

lua = root / '3rd/lua'
compat = root / '3rd/compat-mingw'
def compile(files, *args):
    run('cl.exe', '/nologo','/c','/std:c11','/experimental:c11atomics','/utf-8','/MD','/O2',
        '/D_CRT_SECURE_NO_WARNINGS','/D_CRT_NONSTDC_NO_WARNINGS','/DNOUSE_JEMALLOC',
        '/I'+str(here), '/I'+str(src), '/I'+str(lua), '/I'+str(compat),
        '/I'+str(root/'lualib-src'), '/I'+str(root/'skynet-src'), *args, *files)
    return [f.stem+'.obj' for f in files]

def link(target, objects, exports='', *libs):
    dll = ['/DLL'] if target.endswith('.dll') else []
    run('link.exe','/nologo','/OUT:'+target,'/IMPLIB:'+target+'.lib' if target=='skynet.dll' else '/INCREMENTAL:NO',*dll,*objects,*libs,'kernel32.lib','ws2_32.lib',
        *['/export:'+s for s in exports.split()])

def transform(file, edits=()):
    text = file.read_text(encoding='utf-8')
    for before, after in edits:
        assert before in text, (file, before)
        text = text.replace(before,after)
    # MSVC has no C99 variable-length arrays.
    text = re.sub(r'\b(char|uint8_t|struct epoll_event|pthread_t|struct worker_parm) (\w+)\[((?:sz|size|name_size|thread|max|s|sz_header)\b[ a-z0-9_+]*)\];',
        r'\1 *\2 = _alloca(sizeof(\1)*(\3));',text)
    file_out = src/file.name
    file_out.write_text(text, encoding='utf-8')
    return file_out

def build():
    print('Building Lua and Skynet from',root,flush=True)
    link('lua55.dll',compile([lua/'onelua.c'],'/DMAKE_LIB','/DLUA_BUILD_AS_DLL'))
    link('lua.exe',compile([lua/'lua.c']), '', 'lua55.lib')
    for f in (root/'skynet-src').glob('*.h'):
        shutil.copyfile(f,src/f.name)
    # wepoll returns a HANDLE, never truncate it to the Linux int fd.
    transform(src/'socket_poll.h',[('typedef int poll_fd;', 'typedef void *poll_fd;')])
    transform(src/'socket_epoll.h',[
        ('int efd', 'poll_fd efd'), ('efd == -1','efd == NULL'),
        ('static int\nsp_create','static poll_fd\nsp_create'),('close(efd);','epoll_close(efd);')])
    # WinSock uses a signed result for recv/read. Keep the ABI and the POSIX -1 error.
    transform(compat/'unistd.h',[('#define ssize_t size_t','#define ssize_t intptr_t'),
        ('#define snprintf _snprintf',''), ('#undef far',''),
        ('#include <io.h>', '#include <io.h>\n#define close win_close\n#define read win_read\n#define write win_write'),
        ('#define open _open','#define open _open\n#define unlink _unlink\n#define fdopen _fdopen')])
    unistd = transform(compat/'unistd.c',[
        ('__attribute__((constructor))',''),('__attribute__((destructor))',''),
        ('case CLOCK_MONOTONIC:', 'case CLOCK_MONOTONIC: ;'),
        ('case CLOCK_REALTIME:', 'case CLOCK_REALTIME: ;'),
        ('case CLOCK_THREAD_CPUTIME_ID:', 'case CLOCK_THREAD_CPUTIME_ID: ;'),
        ('static int init_winsock(', 'int init_winsock('),
        # GetThreadTimes yields a duration, not a date relative to FILETIME epoch.
        ('u64.HighPart = user_time.dwHighDateTime;', 'u64.HighPart = user_time.dwHighDateTime; u64.QuadPart += 116444736000000000ULL;')])
    base = ['/FIunistd.h','/DCLOCK_REALTIME=0','/DCLOCK_MONOTONIC=1','/DCLOCK_THREAD_CPUTIME_ID=2','/DFD_SETSIZE=1024']
    core = []
    for f in (root/'skynet-src').glob('*.c'):
        edits = []
        if f.name=='skynet_main.c':
            edits.append(('skynet_globalinit();','extern int init_winsock(void); if(init_winsock()) return 1;\n\tskynet_globalinit();'))
        if f.name=='socket_server.c':
            edits.append(('assert(ss->recvctrl_fd < FD_SETSIZE);','/* WinSock fd_set stores SOCKET values, not a bitmap. */'))
            edits.append(('SO_REUSEADDR','SO_EXCLUSIVEADDRUSE'))
        if f.name=='malloc_hook.c':
            edits.append((' = {};',' = {0};'))
        core.append(transform(f,edits))
    objs = compile(core+[unistd], *base)
    objs += compile([compat/'wepoll.c',compat/'dlfcn.c'])
    exports = 'skynet_error skynet_callback skynet_command skynet_send skynet_sendname skynet_isremote skynet_lalloc skynet_now clock_gettime skynet_harbor_start'
    exports += ' ' + ' '.join(re.findall(r'^(?:int|void|const char \*|struct socket_info \*) (skynet_socket_\w+)\(', (src/'skynet_socket.h').read_text(), re.M))
    link('skynet.exe',objs,exports+' socket_info_release','lua55.lib')
    for name in ('snlua','logger','harbor'):
        file = transform(root/f'service-src/service_{name}.c')
        suffixes = ['create','init','release'] + (['signal'] if name=='snlua' else [])
        link(name+'.dll',compile([file],*base),' '.join(name+'_'+s for s in suffixes),'lua55.lib','skynet.lib')
    modules = [transform(root/f'lualib-src/lua-{n}.c') for n in ('skynet','seri','socket')]
    link('skynet.dll',compile(modules,*base),'luaopen_skynet_core luaopen_skynet_socketdriver','lua55.lib','skynet.lib')

if '--module' not in sys.argv:
    build()
link('storage.dll',compile([server/'storage.c']),'luaopen_storage','lua55.lib','winsqlite3.lib','bcrypt.lib')
print('Built',out)
