"""HTTP front for the post-quantum scanner. Only the mshshuvo.com Worker calls it.

POST /scan   {"domain": "example.com"}   Authorization: Bearer <PQSCAN_TOKEN>
GET  /health
"""
from __future__ import annotations

import hmac
import json
import os
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

from scanner import ScanError, scan, valid_domain

TOKEN = os.environ.get("PQSCAN_TOKEN", "")
MAX_BODY = 1024
SLOTS = threading.BoundedSemaphore(2)   # at most two scans at once on a small free instance


class Handler(BaseHTTPRequestHandler):
    server_version = "pqscan"
    sys_version = ""

    def _send(self, status: int, body: dict) -> None:
        data = json.dumps(body).encode()
        self.send_response(status)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.end_headers()
        self.wfile.write(data)

    def log_message(self, fmt: str, *args) -> None:  # one short line per request, no headers or tokens
        print(json.dumps({"event": "request", "path": self.path[:40], "status": args[1] if len(args) > 1 else ""}), flush=True)

    def do_GET(self) -> None:
        if self.path == "/health":
            self._send(200, {"ok": True})
        else:
            self._send(404, {"error": "not found"})

    def do_POST(self) -> None:
        if self.path != "/scan":
            return self._send(404, {"error": "not found"})
        auth = self.headers.get("Authorization", "")
        if not TOKEN or not hmac.compare_digest(auth.encode(), f"Bearer {TOKEN}".encode()):
            return self._send(401, {"error": "unauthorized"})
        try:
            length = int(self.headers.get("Content-Length", "0"))
        except ValueError:
            length = -1
        if length <= 0 or length > MAX_BODY:
            return self._send(413, {"error": "bad request size"})
        try:
            body = json.loads(self.rfile.read(length))
            domain = valid_domain(body.get("domain", "") if isinstance(body, dict) else "")
        except (ValueError, ScanError) as e:
            return self._send(400, {"error": str(e) if isinstance(e, ScanError) else "invalid request"})
        if not SLOTS.acquire(timeout=20):
            return self._send(503, {"error": "busy"})
        try:
            result = scan(domain)
        except ScanError as e:
            return self._send(400, {"error": str(e)})
        except Exception as e:  # noqa: BLE001
            print(json.dumps({"event": "scan_failed", "domain": domain, "error": type(e).__name__}), flush=True)
            return self._send(500, {"error": "scan failed"})
        finally:
            SLOTS.release()
        print(json.dumps({"event": "scan", "domain": domain, "seconds": result.get("seconds")}), flush=True)
        self._send(200, result)


if __name__ == "__main__":
    if not TOKEN or len(TOKEN) < 32:
        raise SystemExit("PQSCAN_TOKEN must be set (32+ characters)")
    port = int(os.environ.get("PORT", "10000"))
    # Listens on all interfaces inside the container; the hosting platform's proxy is the only way in.
    ThreadingHTTPServer(("0.0.0.0", port), Handler).serve_forever()  # nosec B104
