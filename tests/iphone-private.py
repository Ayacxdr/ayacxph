"""Check Safari's own UI on an ephemeral runner, including a cold private visit.

The simulator must be new. Never open the site outside the private tab first.
No access to website credentials, user settings, analytics or mail.
"""
import json
import os
from pathlib import Path
import re
import signal
import subprocess
import time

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
    try:
        simulator("io", PHONE, "screenshot", str(file), timeout=90)
    except subprocess.TimeoutExpired:
        # Retry only the capture, never the navigation being measured.
        file = SHOTS / f"{name}.png"
        file.unlink(missing_ok=True)
        simulator("io", PHONE, "screenshot", str(file), timeout=150)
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
    if DOMAIN not in text.replace(" ", ""):
        return False
    return True


def first_visit():
    # Only record the test device, never a host display or real user session.
    video = SHOTS / "first.mov"
    with subprocess.Popen(["xcrun", "simctl", "io", PHONE, "recordVideo",
                           "--codec=h264", str(video)]) as process:
        try:
            time.sleep(4)
            keyboard("key code 36")
            time.sleep(12)
        finally:
            process.send_signal(signal.SIGINT)
            try:
                process.wait(timeout=55)
            except subprocess.TimeoutExpired:
                process.kill()
    frames = []
    if video.exists():
        try:
            run(str(TEMP / "recognize"), "--frames", str(video), timeout=120)
            frames = sorted(SHOTS.glob("first-*.png"))
        except subprocess.SubprocessError as error:
            print("Vídeo no disponible", error)
    print("Fotogramas de la primera visita:", len(frames))
    return frames or [capture("first-still")]


def sequence(prefix):
    if prefix == "first":
        frames = first_visit()
    else:
        start = time.monotonic()
        frames = []
        for second in (.4, 1.5, 3, 6, 11):
            time.sleep(max(0, start + second - time.monotonic()))
            frames.append(capture(f"{prefix}-{second}"))
    texts = []
    for index in range(0, len(frames), 5):
        texts.extend(recognize(*frames[index:index + 5]))
    cover = any(is_cover(t) for t in texts)
    banner = any(BANNER.search(t) for t in texts)
    print(f"{prefix} portada={cover} aviso={banner}")
    return cover, banner


def scroll_roundtrip():
    # Use Safari's own page scrolling in the same cold private tab, before reload.
    # Record both directions and check the rendered page, not just key delivery.
    for method, down, up in (("space", "key code 49", "key code 49 using shift down"),
                             ("page", "key code 121", "key code 116")):
        away = []
        for step in range(1, 4):
            keyboard(down)
            time.sleep(2)
            away.append(observe(f"{method}-down-{step}"))
            if "servicios" in away[-1] and not is_cover(away[-1]):
                break
        for step in range(len(away)):
            keyboard(up)
            time.sleep(2)
        back = observe(f"{method}-return")
        if not is_cover(back):
            raise RuntimeError("No volvió a la portada tras subir")
        if any(not is_cover(t) and any(word in t for word in
               ("portafolio", "series", "fotos", "servicios", "sesión", "retratos", "índice"))
               for t in away):
            print("Desplazamiento privado de ida y vuelta confirmado", method)
            return
    raise RuntimeError("No se confirmó la salida de la portada")


def test():
    simulator("bootstatus", PHONE, "-b", timeout=540, stdout=subprocess.DEVNULL)
    run("open", "-a", "Simulator", "--args", "-CurrentDeviceUDID", PHONE)
    time.sleep(7)
    # Launch into a blank profile. Opening even a loopback page can stall
    # during first-run registration of the simulator's URL handler.
    for attempt in range(2):
        try:
            simulator("launch", PHONE, "com.apple.mobilesafari", timeout=165)
            break
        except subprocess.SubprocessError:
            if attempt:
                raise
            time.sleep(8)
    time.sleep(16)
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
    if not any(enter_address(attempt) for attempt in (1, 2)):
        raise RuntimeError("No se pudo escribir la dirección")
    cover, banner = sequence("first")
    if not cover:
        raise RuntimeError("No se reconoce el portafolio en Safari")
    scroll_roundtrip()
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
