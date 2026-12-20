# Dev server that never caches, so edited JS/CSS always reload.   Run:  python serve-nocache.py   ->  http://localhost:8000
# Threaded + big connection queue: the game requests ~100 modules at once and the old single-thread server refused many of them.
import http.server, socketserver

class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header('Cache-Control', 'no-store, no-cache, must-revalidate, max-age=0')
        super().end_headers()
    def log_message(self, fmt, *args):
        pass  # quiet: hundreds of log lines slow the console down; errors still show

class Server(http.server.ThreadingHTTPServer):
    allow_reuse_address = True
    daemon_threads = True
    request_queue_size = 256

with Server(('', 8000), Handler) as server:
    print('Serving http://localhost:8000 (no cache, threaded). Ctrl+C to stop.')
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
