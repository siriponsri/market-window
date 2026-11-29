"""Exercise English to Thai layout switching and type กุ้ง into the spike input."""
import argparse
import ctypes as c
from ctypes import wintypes as w
import os
import subprocess
import time

from PIL import ImageGrab
import psutil

from measure import CANDIDATES, HERE, USER, bars_visible, end_processes, visible_client

USER.GetForegroundWindow.restype = w.HWND
USER.WindowFromPoint.argtypes = [w.POINT]
USER.WindowFromPoint.restype = w.HWND
USER.GetAncestor.argtypes = [w.HWND, w.UINT]
USER.GetAncestor.restype = w.HWND
USER.LoadKeyboardLayoutW.argtypes = [w.LPCWSTR, w.UINT]
USER.LoadKeyboardLayoutW.restype = w.HANDLE
USER.GetKeyboardLayout.argtypes = [w.DWORD]
USER.GetKeyboardLayout.restype = w.HANDLE
USER.PostMessageW.argtypes = [w.HWND, w.UINT, w.WPARAM, w.LPARAM]


class GuiThreadInfo(c.Structure):
    _fields_ = [("cbSize", w.DWORD), ("flags", w.DWORD), ("active", w.HWND), ("focus", w.HWND),
                ("capture", w.HWND), ("menu_owner", w.HWND), ("move_size", w.HWND),
                ("caret", w.HWND), ("caret_rect", w.RECT)]


USER.GetGUIThreadInfo.argtypes = [w.DWORD, c.POINTER(GuiThreadInfo)]


def focus_info():
    info = GuiThreadInfo()
    info.cbSize = c.sizeof(info)
    if not USER.GetGUIThreadInfo(0, c.byref(info)) or not info.focus:
        raise RuntimeError("The foreground control has no keyboard focus")
    thread = USER.GetWindowThreadProcessId(info.focus, None)
    return info.focus, thread, USER.GetKeyboardLayout(thread)


def switch(window, focus, thread, layout):
    # Send to the focused control and let DefWindowProc propagate to the parent as needed.
    USER.PostMessageW(focus, 0x0050, 0, layout)
    time.sleep(0.25)
    if USER.GetKeyboardLayout(thread) != layout and window != focus:
        USER.PostMessageW(window, 0x0050, 0, layout)
        time.sleep(0.25)
    if USER.GetKeyboardLayout(thread) != layout:
        raise RuntimeError("Could not activate the requested keyboard layout")


def key(vk):
    USER.keybd_event(vk, 0, 0, 0)
    USER.keybd_event(vk, 0, 2, 0)
    time.sleep(0.05)


def test(candidate):
    out = HERE / "out"
    exe = out / "installed" / candidate / CANDIDATES[candidate][0]
    profile = str(out / "profiles" / candidate)
    env = dict(os.environ, WEBVIEW2_USER_DATA_FOLDER=profile, MW_ELECTRON_PROFILE=profile)
    env.pop("ELECTRON_RUN_AS_NODE", None)
    proc = subprocess.Popen([str(exe)], cwd=exe.parent, env=env)
    root = psutil.Process(proc.pid)
    try:
        stop = time.monotonic() + 20
        while time.monotonic() < stop and proc.poll() is None:
            window = visible_client(root.pid)
            if window:
                hwnd, client = window
                if bars_visible(client):
                    break
            time.sleep(0.05)
        else:
            raise RuntimeError("Spike did not become visible")
        if USER.GetForegroundWindow() != hwnd:
            raise RuntimeError("Run the input check on a dedicated desktop with the spike focused")
        x, y, width, height, dpi = client
        target = w.POINT(x + round(85 * dpi / 96), y + round(110 * dpi / 96))
        if USER.GetAncestor(USER.WindowFromPoint(target), 2) != hwnd:
            raise RuntimeError("The spike input is covered by another window")
        USER.SetCursorPos(target.x, target.y)
        USER.mouse_event(2, 0, 0, 0, 0)
        USER.mouse_event(4, 0, 0, 0, 0)
        time.sleep(0.25)
        focus, thread, original = focus_info()
        if USER.GetAncestor(focus, 2) != hwnd:
            raise RuntimeError("Refusing to send keys outside the spike window")
        thai = USER.LoadKeyboardLayoutW("0000041e", 0)
        english = USER.LoadKeyboardLayoutW("00000409", 0)
        if not thai or not english:
            raise RuntimeError("Thai Kedmanee and US English layouts must be installed")
        try:
            switch(hwnd, focus, thread, english)
            switch(hwnd, focus, thread, thai)
            if USER.GetForegroundWindow() != hwnd:
                raise RuntimeError("Spike lost foreground focus")
            for vk in (0x44, 0x36, 0x48, 0xDE):
                key(vk)
            time.sleep(0.25)
            ImageGrab.grab((x, y, x + width, y + height), all_screens=True).save(out / f"{candidate}-thai.png")
            print(candidate, "Kedmanee active; sent D, 6, H, OEM_7")
        finally:
            switch(hwnd, focus, thread, original)
    finally:
        end_processes(root)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("candidate", choices=CANDIDATES)
    test(parser.parse_args().candidate)
