"""Windows process-cold benchmark. Run on an unlocked, visible desktop."""
import argparse
import ctypes as c
from ctypes import wintypes as w
import hashlib
import json
import os
from pathlib import Path
import statistics
import subprocess
import time

import psutil

USER = c.WinDLL("user32", use_last_error=True)
GDI = c.WinDLL("gdi32", use_last_error=True)
USER.SetProcessDpiAwarenessContext.argtypes = [w.HANDLE]
USER.SetProcessDpiAwarenessContext.restype = w.BOOL
USER.SetProcessDpiAwarenessContext(-4)
USER.GetDC.argtypes = [w.HWND]
USER.GetDC.restype = w.HDC
USER.ReleaseDC.argtypes = [w.HWND, w.HDC]
USER.GetWindowThreadProcessId.argtypes = [w.HWND, c.POINTER(w.DWORD)]
USER.IsWindowVisible.argtypes = [w.HWND]
USER.ClientToScreen.argtypes = [w.HWND, c.POINTER(w.POINT)]
USER.GetClientRect.argtypes = [w.HWND, c.POINTER(w.RECT)]
USER.GetDpiForWindow.argtypes = [w.HWND]
USER.PostMessageW.argtypes = [w.HWND, w.UINT, w.WPARAM, w.LPARAM]
GDI.GetPixel.argtypes = [w.HDC, c.c_int, c.c_int]
GDI.GetPixel.restype = w.DWORD
ENUMPROC = c.WINFUNCTYPE(w.BOOL, w.HWND, w.LPARAM)

BARS = ((44, 237), (104, 222), (164, 207))
BAR_RGB = (22, 139, 101)
HERE = Path(__file__).resolve().parent
CANDIDATES = {
    "tauri": ("mw-tauri-spike.exe", "MW Tauri Spike"),
    "slint": ("mw-slint-spike.exe", "MW Slint Spike"),
    "electron": ("mw-electron-spike.exe", "MW Electron Spike"),
}


def visible_client(pid):
    windows = []

    @ENUMPROC
    def visit(hwnd, _):
        owner = w.DWORD()
        USER.GetWindowThreadProcessId(hwnd, c.byref(owner))
        if owner.value == pid and USER.IsWindowVisible(hwnd):
            rect = w.RECT()
            USER.GetClientRect(hwnd, c.byref(rect))
            if rect.right >= 600 and rect.bottom >= 350:
                origin = w.POINT()
                USER.ClientToScreen(hwnd, c.byref(origin))
                windows.append((hwnd, (origin.x, origin.y, rect.right, rect.bottom, USER.GetDpiForWindow(hwnd))))
        return True

    USER.EnumWindows(visit, 0)
    return windows[0] if windows else None


def bars_visible(client):
    x, y, _, _, dpi = client
    dc = USER.GetDC(None)
    try:
        for x_css, y_css in BARS:
            pixel = GDI.GetPixel(dc, x + round(x_css * dpi / 96), y + round(y_css * dpi / 96))
            rgb = tuple((pixel >> shift) & 255 for shift in (0, 8, 16))
            if any(abs(a - b) > 5 for a, b in zip(rgb, BAR_RGB)):
                return False
        return True
    finally:
        USER.ReleaseDC(None, dc)


def memory(root):
    processes = []
    for process in [root, *root.children(recursive=True)]:
        try:
            info = process.memory_info()
            processes.append({"name": process.name(), "rss": info.rss, "private": info.private})
        except psutil.NoSuchProcess:
            pass
    return processes


def end_processes(root):
    if root.is_running():
        children = root.children(recursive=True)
        for process in [*reversed(children), root]:
            try:
                process.terminate()
            except psutil.NoSuchProcess:
                pass
        _, alive = psutil.wait_procs([root, *children], timeout=5)
        if alive:
            raise RuntimeError("A spike process remained after termination")
    time.sleep(1)


def trial(name, out, measure=True):
    exe_name, _ = CANDIDATES[name]
    exe = out / "installed" / name / exe_name
    profile = out / "profiles" / name
    env = dict(os.environ, WEBVIEW2_USER_DATA_FOLDER=str(profile), MW_ELECTRON_PROFILE=str(profile))
    env.pop("ELECTRON_RUN_AS_NODE", None)
    start = time.perf_counter()
    subprocess_result = subprocess.Popen([str(exe)], cwd=exe.parent, env=env)
    root = psutil.Process(subprocess_result.pid)
    try:
        consecutive = 0
        spike_window = None
        client = None
        while time.perf_counter() - start < 20 and subprocess_result.poll() is None:
            window = visible_client(root.pid)
            client = None
            if window:
                spike_window, client = window
            consecutive = consecutive + 1 if client and bars_visible(client) else 0
            if consecutive == 2:
                break
            time.sleep(0.01)
        else:
            raise RuntimeError(f"{name}: chart never became visible; exit={subprocess_result.poll()}, client={client}")
        ready = time.perf_counter()
        if not measure:
            time.sleep(2)
            return {}
        time.sleep(max(0, ready + 10 - time.perf_counter()))
        processes = memory(root)
        return {
            "startup_ms": round((ready - start) * 1000, 2),
            "rss_bytes": sum(process["rss"] for process in processes),
            "private_bytes": sum(process["private"] for process in processes),
            "processes": processes,
            "dpi": client[4],
        }
    finally:
        if root.is_running() and spike_window:
            USER.PostMessageW(spike_window, 0x0010, 0, 0)  # WM_CLOSE
            try:
                subprocess_result.wait(timeout=3)
            except subprocess.TimeoutExpired:
                pass
        end_processes(root)


def metadata(name, out):
    installer = out / "installers" / f"{name}.exe"
    installed = out / "installed" / name
    with installer.open("rb") as package_file:
        digest = hashlib.file_digest(package_file, "sha256").hexdigest()
    return {
        "installer_bytes": installer.stat().st_size,
        "installer_sha256": digest,
        "installed_bytes": sum(file.stat().st_size for file in installed.rglob("*") if file.is_file()),
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("candidates", nargs="*", metavar="CANDIDATE")
    args = parser.parse_args()
    names = args.candidates or list(CANDIDATES)
    if any(name not in CANDIDATES for name in names) or len(set(names)) != len(names):
        parser.error("Each candidate must be unique and named tauri, slint or electron.")
    out = HERE / "out"
    result = {name: {**metadata(name, out), "trials": [], "errors": []} for name in names}
    for name in names:
        trial(name, out, measure=False)
    for index in range(8):
        offset = index % len(names)
        for name in names[offset:] + names[:offset]:
            details = result[name]
            if len(details["trials"]) == 5:
                continue
            try:
                row = trial(name, out)
            except RuntimeError as error:
                if "chart never became visible" not in str(error):
                    raise
                details["errors"].append({"cycle": index + 1, "message": str(error)})
                print(name, index + 1, error, flush=True)
            else:
                row["cycle"] = index + 1
                details["trials"].append(row)
                print(name, index + 1, row["startup_ms"], row["rss_bytes"], flush=True)
            (out / "measurements-progress.json").write_text(json.dumps(result, indent=2), encoding="utf-8")
        if all(len(details["trials"]) == 5 for details in result.values()):
            break
    for details in result.values():
        if not details["trials"]:
            continue
        for metric in ("startup_ms", "rss_bytes", "private_bytes"):
            values = [row[metric] for row in details["trials"]]
            details[metric] = {"median": statistics.median(values), "min": min(values), "max": max(values)}
    (out / "measurements.json").write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
