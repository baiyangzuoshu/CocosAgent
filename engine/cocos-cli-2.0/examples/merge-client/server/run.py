"""Local launcher. All networking, game commands and storage belong to Skynet."""
import os
import http.client
import subprocess
import sys
import threading
import webbrowser
from prepare import SERVER, prepare


def running():
    # Do not launch a second player service or open an unrelated local page.
    conn = http.client.HTTPConnection('127.0.0.1', 19837, timeout=2)
    try:
        conn.request('GET', '/')
        reply = conn.getresponse()
        return reply.status == 200 and reply.getheader('Server') == 'Merge-Skynet'
    except (OSError, http.client.HTTPException):
        return False
    finally:
        conn.close()


def run():
    if '--open' in sys.argv and running():
        webbrowser.open('http://127.0.0.1:19837/')
        return 0
    prepare()
    windows = sys.platform == 'win32'
    native = SERVER / '.build/skynet.exe' if windows else SERVER.parents[4] / 'skynet/skynet'
    config = 'config' if windows else 'config.linux'
    if not native.is_file():
        raise SystemExit('Build the native Skynet runtime first. See server/README.md.')
    env = os.environ.copy()
    env.pop('MERGE_SAVE_DIR', None)
    with subprocess.Popen([native, config], cwd=SERVER, env=env, stdout=subprocess.PIPE,
                          stderr=subprocess.STDOUT, encoding='utf-8', errors='replace') as proc:
        def timeout():
            if proc.poll() is None:
                print('Skynet startup timed out. Check the runtime and port 19837.', flush=True)
                proc.terminate()
        timer = threading.Timer(35, timeout)
        timer.start()
        ready = False
        try:
            for line in proc.stdout:
                print(line.rstrip(), flush=True)
                if 'MERGE_SKYNET_READY' in line and not ready:
                    ready = True
                    timer.cancel()
                    print('http://127.0.0.1:19837/    Ctrl+C to stop Skynet', flush=True)
                    if '--open' in sys.argv:
                        webbrowser.open('http://127.0.0.1:19837/')
            return proc.wait() if ready else 1
        except KeyboardInterrupt:
            return 0
        finally:
            timer.cancel()
            if proc.poll() is None:
                proc.terminate()


if __name__ == '__main__':
    sys.exit(run())
