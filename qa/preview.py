"""Local WebGL test pages, with a fresh module graph on every reload."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import sys


class Preview(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, format, *args):
        if args[1] not in ('200','304'):
            super().log_message(format,*args)

    def translate_path(self, path):
        # Only public game files and test pages are in this preview.
        resolved = Path(super().translate_path(path)).resolve()
        if resolved.is_relative_to(Path.cwd()/'docs') or (
                resolved.is_relative_to(Path.cwd()/'qa') and resolved.suffix=='.html'):
            return str(resolved)
        return str(Path.cwd()/'docs'/'not-a-page')


if __name__ == '__main__':
    port=int(sys.argv[1] if len(sys.argv)>1 else 5091)
    print('http://127.0.0.1:%d/qa/shore.html' % port)
    ThreadingHTTPServer(('127.0.0.1',port),Preview).serve_forever()
