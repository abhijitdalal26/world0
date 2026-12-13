"""Loopback-only server. Only the build output and validated snapshot are exposed."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import os
from pathlib import Path
import threading
import time
from urllib.parse import urlsplit
from refresh import base, build

dist = base / 'dist'
snapshot = base / 'public/world.json'

def refresh_loop():
    while True:
        try:
            build()
        except Exception as error:
            print('Refresh failed. Keeping the previous snapshot.', repr(error), flush=True)
        time.sleep(3600)

class AtlasHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=str(dist), **kwargs)

    def list_directory(self, path):
        self.send_error(404)

    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')
        self.send_header('X-Content-Type-Options','nosniff')
        super().end_headers()

    def send_head(self):
        if urlsplit(self.path).path == '/world.json' and snapshot.exists():
            fp=snapshot.open('rb')
            self.send_response(200)
            self.send_header('Content-Type', 'application/json')
            self.send_header('Content-Length',str(os.fstat(fp.fileno()).st_size))
            self.end_headers()
            return fp
        return super().send_head()

if __name__=='__main__':
    if not (dist/'index.html').is_file():
        raise SystemExit('Build the app with npm run build first.')
    server=ThreadingHTTPServer(('127.0.0.1',4173), AtlasHandler)
    threading.Thread(target=refresh_loop, daemon=True).start()
    print('Islescope at http://localhost:4173',flush=True)
    server.serve_forever()
