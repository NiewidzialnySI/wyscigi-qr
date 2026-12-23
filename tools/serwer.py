"""Lokalny serwer gry bez pamięci podręcznej: python tools/serwer.py [port]. Zawsze podaje najnowsze pliki."""
import functools, http.server, os, sys
class Bez(http.server.SimpleHTTPRequestHandler):
    def end_headers(self): self.send_header('Cache-Control', 'no-cache'); super().end_headers()
    def log_message(self, *a): pass
root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
http.server.ThreadingHTTPServer(('127.0.0.1', int(sys.argv[1]) if len(sys.argv) > 1 else 8123), functools.partial(Bez, directory=root)).serve_forever()
