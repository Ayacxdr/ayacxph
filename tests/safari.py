"""Smoke-test dist in Apple's Safari on an isolated, standard macOS runner.

The loopback fixture never serves the Worker and cannot deliver messages.
Only the test document knows about the verification script and result path.
"""
import json
import os
import subprocess
import sys
import threading
import time
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
connected = threading.Event()
done = threading.Event()
result = {}


def command(*args, timeout=180):
    return subprocess.check_output(args, text=True, timeout=timeout).strip()


def start_phone():
    devices = json.loads(command("xcrun", "simctl", "list", "devices", "available", "-j"))
    candidates = [(runtime, d["name"], d["udid"]) for runtime, group in devices["devices"].items()
                  if ".iOS-" in runtime for d in group if d["name"].startswith("iPhone")]
    if major := os.environ.get("IOS_MAJOR"):
        candidates = [d for d in candidates if f".iOS-{major}-" in d[0]]
    runtime, name, udid = max(candidates, key=lambda d: (d[0], d[1] == "iPhone 16", d[1]))
    print(runtime, name, flush=True)
    subprocess.run(["xcrun", "simctl", "boot", udid], check=True, timeout=120)
    with open(os.environ["GITHUB_ENV"], "a") as env:
        print("SIMULATOR_UDID=" + udid, file=env)


def private_window(url):
    # Use a private window only when the runner permits menu automation.
    # Check the window's title before navigating. Never change system permissions.
    script = f'''
        tell application "Safari" to activate
        tell application "System Events" to tell process "Safari"
            keystroke "n" using {{shift down, command down}}
            delay 2
            if name of front window does not contain "Private" then error "Private window unavailable"
            keystroke "l" using command down
            delay 0.5
            keystroke "{url}"
            delay 0.5
            key code 36
            delay 2
            if name of front window does not contain "Private" then error "Private window changed"
        end tell
    '''
    try:
        command("osascript", "-e", script)
        print("Ventana privada confirmada antes y después de navegar.", flush=True)
    except (subprocess.SubprocessError, OSError):
        sys.exit("El ejecutor no pudo confirmar una ventana privada de Safari.")


class Fixture(SimpleHTTPRequestHandler):
    def __init__(self, *args):
        super().__init__(*args, directory=str(ROOT / "dist"))

    def log_message(self, *args):
        pass

    def do_GET(self):
        if self.path.split("?")[0] == "/config.js":
            time.sleep(1)  # Allow a first paint before the deferred scripts arrive.
        if self.path.endswith("/space-grotesk-latin.woff2"):
            time.sleep(0.6)  # Reproduce a late display font on a cold visit.
        if self.path == "/cover-ready":
            if mode == "iphone":
                # The privacy suggestion is outside the DOM. Capture only this fresh simulator.
                try:
                    command("xcrun", "simctl", "io", phone, "screenshot",
                            os.path.join(os.environ["RUNNER_TEMP"], "safari-cover.png"), timeout=25)
                except subprocess.SubprocessError:
                    print("Captura del simulador no disponible.", flush=True)
            self.send_response(204)
            self.end_headers()
            return
        if self.path != "/":
            return super().do_GET()
        connected.set()
        print("Safari conectado", self.headers.get("User-Agent"), flush=True)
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
    mode = sys.argv[1]
    if mode == "boot":
        start_phone()
        sys.exit(0)
    if mode == "iphone":
        phone = os.environ["SIMULATOR_UDID"]
        subprocess.run(["xcrun", "simctl", "bootstatus", phone, "-b"],
                       check=True, timeout=360, stdout=subprocess.DEVNULL)
    with ThreadingHTTPServer(("127.0.0.1", 0), Fixture) as server:
        url = f"http://127.0.0.1:{server.server_port}/"
        threading.Thread(target=server.serve_forever, daemon=True).start()
        if mode == "iphone":
            for attempt in range(3):
                # Never open a second tab over an active animation/scroll test.
                if done.is_set() or connected.is_set():
                    break
                try:
                    command("xcrun", "simctl", "openurl", phone, url)
                    if done.wait(55):
                        break
                except subprocess.SubprocessError as error:
                    print("Safari iOS", attempt + 1, str(error), flush=True)
                    done.wait(10)
        elif mode == "private":
            private_window(url)
        else:
            command("open", "-a", "Safari", url)
        if not done.wait(85):
            sys.exit("Safari no comunicó el resultado a la prueba local.")
        print(json.dumps(result, ensure_ascii=False), flush=True)
        if not result.get("ok"):
            sys.exit("Falló la prueba de Safari.")
