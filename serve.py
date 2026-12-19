import functools
import http.server
import os
import re
import socket
import socketserver
import sys
import threading
import webbrowser
from pathlib import Path


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {
        **http.server.SimpleHTTPRequestHandler.extensions_map,
        '.js': 'text/javascript; charset=utf-8',
        '.mjs': 'text/javascript; charset=utf-8',
        '.json': 'application/json; charset=utf-8',
        '.wasm': 'application/wasm',
        '.webp': 'image/webp',
        '.glb': 'model/gltf-binary',
        '.mp4': 'video/mp4',
        '.woff2': 'font/woff2',
        '.svg': 'image/svg+xml',
    }

    def end_headers(self):
        self.send_header('Accept-Ranges', 'bytes')
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()

    def do_GET(self):
        if self._serve_range(False):
            return
        super().do_GET()

    def do_HEAD(self):
        if self._serve_range(True):
            return
        super().do_HEAD()

    def _serve_range(self, head_only=False):
        range_header = self.headers.get('Range')
        if not range_header or not range_header.startswith('bytes='):
            return False
        path = self.translate_path(self.path)
        if not os.path.isfile(path):
            return False
        size = os.path.getsize(path)
        m = re.match(r'bytes=(\d*)-(\d*)', range_header)
        if not m:
            return False
        s_str, e_str = m.group(1), m.group(2)
        if s_str:
            start = int(s_str)
            end = int(e_str) if e_str else size - 1
        else:
            length = int(e_str)
            start = max(0, size - length)
            end = size - 1
        if start >= size or end < start:
            self.send_response(416)
            self.send_header('Content-Range', f'bytes */{size}')
            self.end_headers()
            return True
        end = min(end, size - 1)
        length = end - start + 1
        self.send_response(206)
        self.send_header('Content-Type', self.guess_type(path))
        self.send_header('Content-Range', f'bytes {start}-{end}/{size}')
        self.send_header('Content-Length', str(length))
        self.end_headers()
        if head_only:
            return True
        with open(path, 'rb') as f:
            f.seek(start)
            remaining = length
            while remaining > 0:
                chunk = f.read(min(1024 * 1024, remaining))
                if not chunk:
                    break
                try:
                    self.wfile.write(chunk)
                except (BrokenPipeError, ConnectionResetError):
                    break
                remaining -= len(chunk)
        return True

    def log_message(self, fmt, *args):
        sys.stdout.write('[Site 3D] ' + (fmt % args) + '\n')
        sys.stdout.flush()


def find_port(start=8080):
    for port in range(start, start + 40):
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            try:
                s.bind(('127.0.0.1', port))
                return port
            except OSError:
                continue
    return start


def main():
    root = Path(__file__).resolve().parent
    os.chdir(root)
    port = find_port(8080)
    handler = functools.partial(QuietHandler, directory=str(root))
    socketserver.ThreadingTCPServer.allow_reuse_address = True
    with socketserver.ThreadingTCPServer(('127.0.0.1', port), handler) as httpd:
        url = f'http://localhost:{port}/'
        print('=' * 58)
        print('  COUSCOUSART TV — SITE LOCAL LANCE !')
        print(f'  Adresse : {url}')
        print('  Laisse cette fenetre ouverte pendant que tu regardes le site.')
        print('  Pour arreter le site : Ctrl+C ou ferme cette fenetre.')
        print('=' * 58)
        if not os.environ.get('CC_NO_BROWSER'):
            threading.Timer(1.0, lambda: webbrowser.open(url)).start()
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == '__main__':
    main()
