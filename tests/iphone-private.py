"""Check Safari's own UI on an ephemeral runner, including a cold private visit.

The simulator must be new. Never open the site outside the private tab first.
No access to website credentials, user settings, analytics or mail.
"""
import json
import os
from pathlib import Path
import re
import subprocess
import time
import threading
from http.server import BaseHTTPRequestHandler, HTTPServer

assert os.environ.get("GITHUB_ACTIONS") == "true"
PHONE = os.environ["SIMULATOR_UDID"]
TEMP = Path(os.environ["RUNNER_TEMP"])
SHOTS = TEMP / "safari"
SHOTS.mkdir(exist_ok=True)
DOMAIN = "ayacxph.com"
BANNER = re.compile("reduce protections|advanced privacy protections|reducir protecciones|protecciones de privacidad")
PRIVATE = re.compile("private browsing|navegación privada")


def run(*cmd, timeout=60, **options):
    return subprocess.run(cmd, check=True, text=True, timeout=timeout, **options)


def simulator(*cmd, **options):
    return run("xcrun", "simctl", *cmd, **options)


def keyboard(commands):
    # Only send keyboard events to the test device while Simulator is active.
    run("osascript", "-e", f'''
        tell application "System Events" to tell process "Simulator"
            if not frontmost then error "Simulator is not active"
            {commands}
        end tell
    ''')


def capture(name):
    file = SHOTS / f"{name}.png"
    simulator("io", PHONE, "screenshot", str(file), stderr=subprocess.DEVNULL, timeout=150)
    return file


def recognize(*files):
    out = run(str(TEMP / "recognize"), *map(str, files), capture_output=True, timeout=160)
    frames = []
    lines = out.stdout.splitlines()
    if len(lines) != len(files):
        raise RuntimeError('Reconocimiento incompleto')
    for file, line in zip(files, lines):
        text = " ".join(json.loads(line)).lower()
        print(file.stem, text[:900])
        frames.append(text)
    return frames


def observe(name):
    return recognize(capture(name))[0]


def is_cover(text):
    return any(label in text for label in ("explorar portafolio", "fotografía de autor", "de mirar", "retratos y eventos"))


def private_start(name):
    text = observe(name)
    if not PRIVATE.search(text) or is_cover(text):
        raise RuntimeError("No se identifica el inicio privado")
    if "is locked" in text or "locked private browsing" in text:
        raise RuntimeError("La pestaña privada está bloqueada")


def enter_address(attempt):
    time.sleep(1.5)
    if attempt == 1:
        keyboard(f'''repeat with k in characters of "{DOMAIN}"
            keystroke (contents of k)
            delay 0.2
        end repeat''')
    else:
        run("pbcopy", input=DOMAIN)
        simulator("pbcopy", PHONE, input=DOMAIN)
        keyboard('keystroke "a" using command down')
        keyboard('keystroke "v" using command down')
    time.sleep(1.2)
    text = observe("address" + str(attempt))
    if "ayacxph.com" not in text.replace(" ", ""):
        return False
    keyboard("key code 36")
    return True


def sequence(prefix):
    start = time.monotonic()
    frames = []
    for second in (.4, 1.5, 3, 6, 11):
        time.sleep(max(0, start + second - time.monotonic()))
        frames.append(capture(f"{prefix}-{second}"))
    texts = recognize(*frames)
    cover = any(is_cover(t) for t in texts)
    banner = any(BANNER.search(t) for t in texts)
    print(f"{prefix} portada={cover} aviso={banner}")
    return cover, banner


class Start(BaseHTTPRequestHandler):
    def do_GET(self):
        self.send_response(200)
        self.send_header("Content-Type", "text/html")
        self.end_headers()
        self.wfile.write(b"<title>Initial screen</title>Safari ready")


def test():
    simulator("bootstatus", PHONE, "-b", timeout=540, stdout=subprocess.DEVNULL)
    run("open", "-a", "Simulator", "--args", "-CurrentDeviceUDID", PHONE)
    time.sleep(7)
    # Let the simulator finish Safari's initial launch on an empty loopback
    # page. No request to the public site precedes the private tab.
    with HTTPServer(("127.0.0.1", 0), Start) as server:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        simulator("openurl", PHONE, f"http://127.0.0.1:{server.server_port}/", timeout=150)
        time.sleep(12)
        server.shutdown()
    run("osascript", "-e", 'tell application "Simulator" to activate')
    time.sleep(3)
    # Route host keystrokes to the ephemeral iPhone. No Safari settings are changed.
    keyboard('''try
        set connection to menu item "Connect Hardware Keyboard" of menu 1 of menu item "Keyboard" of menu 1 of menu bar item "I/O" of menu bar 1
        if (value of attribute "AXMenuItemMarkChar" of connection) is missing value then click connection
    end try''')
    keyboard('keystroke "n" using {command down, shift down}')
    time.sleep(5)
    first = observe("onboarding")
    if "locked private browsing" in first and "not now" in first:
        time.sleep(3)
    private_start("private-start")
    for attempt in (1, 2):
        if not enter_address(attempt):
            continue
        cover, banner = sequence("first")
        if not cover and not banner and attempt == 1:
            private_start('address-retry')
            continue
        if not cover:
            raise RuntimeError("No se reconoce el portafolio en Safari")
        break
    else:
        raise RuntimeError("No se pudo escribir la dirección")
    keyboard('keystroke "r" using command down')
    reloaded, again = sequence("reload")
    keyboard('keystroke "t" using command down')
    time.sleep(4)
    private_start("private-end")
    if not reloaded:
        raise RuntimeError("Sin portada tras recargar")
    print("Inicio privado confirmado antes y después de la visita.")
    if banner or again:
        raise RuntimeError("Revisar aviso de privacidad nativo")


if __name__ == "__main__":
    test()
