"""Smoke-test dist in Apple's Safari on an isolated, standard macOS runner.

The loopback fixture never serves the Worker and cannot deliver messages.
Only the test document knows about the verification script and result path.
"""
import json
import subprocess
import sys
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
done = threading.Event()
result = {}


def command(*args):
    return subprocess.check_output(args, text=True, timeout=180).strip()


def boot_phone():
    devices = json.loads(command("xcrun", "simctl", "list", "devices", "available", "-j"))
    candidates = [(runtime, d["name"], d["udid"]) for runtime, group in devices["devices"].items()
                  if ".iOS-" in runtime for d in group if d["name"].startswith("iPhone")]
    runtime, name, udid = sorted(candidates)[-1]
    print(runtime, name, flush=True)
    command("xcrun", "simctl", "bootstatus", udid, "-b")
    return udid


class Fixture(SimpleHTTPRequestHandler):
    def __init__(self, *args):
        super().__init__(*args, directory=str(ROOT / "dist"))

    def log_message(self, *args):
        pass

    def do_GET(self):
        if self.path != "/":
            return super().do_GET()
        page = (ROOT / "dist/index.html").read_text(encoding="utf8")
        test = (ROOT / "tests/safari.js").read_text(encoding="utf8")
        page = page.replace("</head>", "<script>" + test + "</script></head>")
        payload = page.encode()
        self.send_response(200)
        self.send_header("Content-Type", "text/html; charset=utf-8")
        self.send_header("Content-Length", str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)

    def do_POST(self):
        if self.path != "/result":
            self.send_error(405)
            return
        result.update(json.loads(self.rfile.read(min(int(self.headers["Content-Length"]), 8192))))
        self.send_response(204)
        self.end_headers()
        done.set()


if __name__ == "__main__":
    phone = boot_phone() if sys.argv[1] == "iphone" else None
    with ThreadingHTTPServer(("127.0.0.1", 0), Fixture) as server:
        url = f"http://127.0.0.1:{server.server_port}/"
        threading.Thread(target=server.serve_forever, daemon=True).start()
        if phone:
            command("xcrun", "simctl", "openurl", phone, url)
        else:
            command("open", "-a", "Safari", url)
        if not done.wait(85):
            sys.exit("Safari no comunicó el resultado a la prueba local.")
        print(json.dumps(result, ensure_ascii=False), flush=True)
        if not result.get("ok"):
            sys.exit("Falló la prueba de Safari.")
