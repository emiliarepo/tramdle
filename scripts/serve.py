"""Serve the static site locally, allowing simultaneous ES module loads."""

from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path


class LocalServer(ThreadingHTTPServer):
    request_queue_size = 64


if __name__ == "__main__":
    root = Path(__file__).resolve().parents[1] / "dist"
    handler = partial(SimpleHTTPRequestHandler, directory=root)
    with LocalServer(("127.0.0.1", 4180), handler) as server:
        print("Tramdle is running at http://127.0.0.1:4180/")
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass
