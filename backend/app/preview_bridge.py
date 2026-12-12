"""Loopback-only authenticated proxy for registered MycoMind app previews.

Docker Desktop containers can reach this Mac loopback listener through
host.docker.internal. The listener never binds to a LAN interface and only
forwards to a project's registered 127.0.0.1 preview port.
"""

from __future__ import annotations

import hmac
import http.client
import secrets
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import unquote, urlsplit

from . import mycomind_builder as builder

HOST = "127.0.0.1"
PORT = 4324
TOKEN_PATH = builder.DATA_DIR / "preview-bridge.token"
BRIDGE_HOST = f"host.docker.internal:{PORT}"
_SERVER: ThreadingHTTPServer | None = None
_THREAD: threading.Thread | None = None
_LOCK = threading.Lock()


def token() -> str:
    TOKEN_PATH.parent.mkdir(parents=True, exist_ok=True)
    try:
        value = TOKEN_PATH.read_text().strip()
        if len(value) >= 40:
            return value
    except OSError:
        pass
    value = secrets.token_urlsafe(48)
    TOKEN_PATH.write_text(value + "\n")
    TOKEN_PATH.chmod(0o600)
    return value


def _target(project_id: str, port_text: str, raw_path: str) -> tuple[int, str] | None:
    if not project_id or not port_text.isdigit():
        return None
    port = int(port_text)
    if not 1024 <= port <= 65535:
        return None
    decoded = raw_path or "/"
    for _ in range(3):
        decoded = unquote(decoded)
    if "\x00" in decoded or any(part == ".." for part in decoded.split("/")):
        return None
    try:
        project = builder.get_project(project_id)
    except (KeyError, ValueError):
        return None
    if int(project.get("preview_port") or 0) != port:
        return None
    return port, decoded if decoded.startswith("/") else "/" + decoded


class _Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"
    server_version = "MycoMindPreviewBridge/1"

    def log_message(self, _format: str, *_args: object) -> None:
        return

    def _reply(self, status: int, body: bytes, content_type: str = "text/plain") -> None:
        self.send_response(status)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        if self.command != "HEAD":
            self.wfile.write(body)

    def _proxy(self) -> None:
        supplied = self.headers.get("Authorization", "").removeprefix("Bearer ").strip()
        if not supplied or not hmac.compare_digest(supplied, token()):
            self._reply(401, b"Preview bridge authentication required")
            return
        if self.headers.get("Host", "").lower() != BRIDGE_HOST:
            self._reply(421, b"Unexpected preview bridge host")
            return
        parsed = urlsplit(self.path)
        parts = parsed.path.split("/", 4)
        if len(parts) < 4 or parts[1] != "p":
            self._reply(404, b"Unknown preview route")
            return
        if self.headers.get("X-MycoMind-Project", "") != parts[2]:
            self._reply(403, b"Preview request is outside the active project session")
            return
        target = _target(parts[2], parts[3], "/" + parts[4] if len(parts) > 4 else "/")
        if target is None:
            self._reply(403, b"Preview is not registered for this project")
            return
        port, path = target
        upstream_path = path + (("?" + parsed.query) if parsed.query else "")
        body = None
        try:
            length = int(self.headers.get("Content-Length", "0") or 0)
            if length < 0 or length > 20 * 1024 * 1024:
                self._reply(413, b"Request body too large")
                return
            body = self.rfile.read(length) if length else None
            connection = http.client.HTTPConnection("127.0.0.1", port, timeout=20)
            headers = {
                key: value
                for key, value in self.headers.items()
                if key.lower() not in {"host", "authorization", "connection", "proxy-connection"}
            }
            headers["Host"] = f"127.0.0.1:{port}"
            headers["Connection"] = "close"
            if "Origin" in headers:
                origin = headers["Origin"]
                headers["Origin"] = origin.replace(f"http://{BRIDGE_HOST}", f"http://127.0.0.1:{port}")
            connection.request(self.command, upstream_path, body=body, headers=headers)
            response = connection.getresponse()
            payload = response.read(20 * 1024 * 1024 + 1)
            if len(payload) > 20 * 1024 * 1024:
                self._reply(502, b"Preview response too large")
                connection.close()
                return
            self.send_response(response.status, response.reason)
            for key, value in response.getheaders():
                lower = key.lower()
                if lower in {"connection", "transfer-encoding", "content-length", "server", "date"}:
                    continue
                if lower == "location":
                    value = value.replace(
                        f"http://127.0.0.1:{port}",
                        f"http://{BRIDGE_HOST}/p/{parts[2]}/{port}",
                    )
                    value = value.replace(
                        f"http://localhost:{port}",
                        f"http://{BRIDGE_HOST}/p/{parts[2]}/{port}",
                    )
                self.send_header(key, value)
            self.send_header("Content-Length", str(len(payload)))
            self.send_header("Connection", "close")
            self.end_headers()
            if self.command != "HEAD":
                self.wfile.write(payload)
            connection.close()
        except (OSError, http.client.HTTPException, ValueError):
            self._reply(502, b"Registered local preview is unavailable")

    do_GET = _proxy
    do_HEAD = _proxy
    do_POST = _proxy
    do_PUT = _proxy
    do_PATCH = _proxy
    do_DELETE = _proxy
    do_OPTIONS = _proxy


def start() -> dict[str, object]:
    global _SERVER, _THREAD
    with _LOCK:
        if _SERVER is not None:
            return {"running": True, "host": HOST, "port": PORT}
        token()
        try:
            server = ThreadingHTTPServer((HOST, PORT), _Handler)
        except OSError as exc:
            return {"running": False, "host": HOST, "port": PORT, "error": str(exc)}
        server.daemon_threads = True
        thread = threading.Thread(target=server.serve_forever, name="mycomind-preview-bridge", daemon=True)
        thread.start()
        _SERVER, _THREAD = server, thread
        return {"running": True, "host": HOST, "port": PORT}


def status() -> dict[str, object]:
    return {"running": _SERVER is not None, "host": HOST, "port": PORT, "container_host": BRIDGE_HOST}
