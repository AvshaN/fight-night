# Local test server for the app. Usage, from the repository root:  python tools/serve.py [port] [--sw]
# Nothing is cached, so every reload shows the files as they are now. The service worker (sw.js) is refused unless
# --sw is given: an installed worker would keep serving old copies of the app while you work on it.
import functools, http.server, os, sys

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
args = [a for a in sys.argv[1:] if not a.startswith('--')]
port = int(args[0]) if args else 8765
allow_sw = '--sw' in sys.argv

class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store')
        super().end_headers()
    def guess_type(self, path):
        t = super().guess_type(path)
        return t + '; charset=utf-8' if t in ('text/html', 'text/javascript', 'application/javascript') else t
    def send_head(self):
        if not allow_sw and self.path.split('?')[0].endswith('/sw.js'):
            self.send_error(404, 'service worker off while testing (start with --sw to allow it)')
            return None
        return super().send_head()

print(f'Fight Night Referee on http://localhost:{port}/  (service worker {"on" if allow_sw else "off"})', flush=True)
http.server.ThreadingHTTPServer(('127.0.0.1', port), functools.partial(Handler, directory=root)).serve_forever()
