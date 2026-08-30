export interface ProjectFile {
  path: string;
  category: 'core' | 'backend' | 'frontend' | 'scripts' | 'docs';
  description: string;
  content: string;
}

export const PROJECT_FILES: ProjectFile[] = [
  {
    path: 'app.py',
    category: 'core',
    description: 'Main Flask Web Application Server & REST API endpoints',
    content: `"""
Android Web Mirror - Main Flask Application Server
Provides HTTP REST endpoints and live video streaming for browser-based Android control.
"""

import os
import sys
import time
from typing import Generator
from flask import Flask, render_template, request, jsonify, Response
from flask_cors import CORS

from backend.adb_manager import ADBManager
from backend.scrcpy_manager import ScrcpyManager
from backend.device_manager import DeviceManager

app = Flask(__name__, template_folder="templates", static_folder="static")
CORS(app)

adb_mgr = ADBManager()
scrcpy_mgr = ScrcpyManager()
device_mgr = DeviceManager(adb=adb_mgr, scrcpy=scrcpy_mgr)

KEYCODES = {
    "HOME": 3, "BACK": 4, "POWER": 26, "VOLUME_UP": 24, "VOLUME_DOWN": 25,
    "RECENTS": 187, "APP_SWITCH": 187, "ENTER": 66, "DEL": 67,
    "BACKSPACE": 67, "TAB": 61, "ESCAPE": 111, "MENU": 82,
}

@app.route("/")
def index():
    return render_template("index.html")

@app.route("/api/status", methods=["GET"])
def get_status():
    return jsonify(device_mgr.get_state())

@app.route("/api/select_device", methods=["POST"])
def select_device():
    data = request.get_json(silent=True) or {}
    serial = data.get("serial")
    if not serial:
        return jsonify({"success": False, "error": "Serial is required"}), 400
    ok = device_mgr.select_device(serial)
    return jsonify({"success": ok, "serial": serial})

@app.route("/api/start_mirror", methods=["POST"])
def start_mirror():
    data = request.get_json(silent=True) or {}
    max_size = int(data.get("max_size", 1080))
    bit_rate = str(data.get("bit_rate", "8M"))
    ok, msg = device_mgr.start_mirror(max_size=max_size, bit_rate=bit_rate)
    return jsonify({"success": ok, "message": msg})

@app.route("/api/stop_mirror", methods=["POST"])
def stop_mirror():
    ok, msg = device_mgr.stop_mirror()
    return jsonify({"success": ok, "message": msg})

@app.route("/api/tap", methods=["POST"])
def tap():
    data = request.get_json(silent=True) or {}
    serial = device_mgr.selected_serial
    if not serial:
        return jsonify({"success": False, "error": "No device connected"}), 400
    ok = adb_mgr.tap(serial, float(data.get("x", 0.5)), float(data.get("y", 0.5)))
    return jsonify({"success": ok})

@app.route("/api/swipe", methods=["POST"])
def swipe():
    data = request.get_json(silent=True) or {}
    serial = device_mgr.selected_serial
    if not serial:
        return jsonify({"success": False, "error": "No device connected"}), 400
    ok = adb_mgr.swipe(serial, float(data.get("x1", 0.5)), float(data.get("y1", 0.5)),
                       float(data.get("x2", 0.5)), float(data.get("y2", 0.5)),
                       duration_ms=int(data.get("duration_ms", 300)))
    return jsonify({"success": ok})

@app.route("/api/long_press", methods=["POST"])
def long_press():
    data = request.get_json(silent=True) or {}
    serial = device_mgr.selected_serial
    if not serial:
        return jsonify({"success": False, "error": "No device connected"}), 400
    ok = adb_mgr.long_press(serial, float(data.get("x", 0.5)), float(data.get("y", 0.5)),
                            duration_ms=int(data.get("duration_ms", 750)))
    return jsonify({"success": ok})

@app.route("/api/keyevent", methods=["POST"])
def keyevent():
    data = request.get_json(silent=True) or {}
    serial = device_mgr.selected_serial
    if not serial:
        return jsonify({"success": False, "error": "No device connected"}), 400
    key = data.get("key", "").upper()
    keycode = data.get("keycode") or KEYCODES.get(key)
    if keycode is None:
        return jsonify({"success": False, "error": f"Unknown key {key}"}), 400
    ok = adb_mgr.keyevent(serial, int(keycode))
    return jsonify({"success": ok, "keycode": keycode})

@app.route("/api/text", methods=["POST"])
def send_text():
    data = request.get_json(silent=True) or {}
    serial = device_mgr.selected_serial
    if not serial:
        return jsonify({"success": False, "error": "No device connected"}), 400
    ok = adb_mgr.type_text(serial, data.get("text", ""))
    return jsonify({"success": ok})

@app.route("/api/screenshot")
def screenshot():
    serial = device_mgr.selected_serial
    if not serial:
        return ("No device connected", 404)
    raw_png = adb_mgr.capture_screenshot(serial)
    if not raw_png:
        return ("Capture failed", 500)
    return Response(raw_png, mimetype="image/png", headers={"Cache-Control": "no-cache"})

def generate_mjpeg_stream() -> Generator[bytes, None, None]:
    while True:
        serial = device_mgr.selected_serial
        if serial:
            raw_png = adb_mgr.capture_screenshot(serial)
            if raw_png:
                yield (b"--frame\\r\\nContent-Type: image/png\\r\\n\\r\\n" + raw_png + b"\\r\\n")
            else:
                time.sleep(0.1)
        else:
            time.sleep(0.5)

@app.route("/video_feed")
def video_feed():
    return Response(generate_mjpeg_stream(), mimetype="multipart/x-mixed-replace; boundary=frame")

if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    print(f"Android USB Mirror running at: http://localhost:{port}")
    app.run(host="0.0.0.0", port=port, debug=False, threaded=True)`
  },
  {
    path: 'backend/adb_manager.py',
    category: 'backend',
    description: 'ADB detection, device querying, and input injection (tap, swipe, keyevent, text)',
    content: `"""ADB Manager - Handles communication with Android devices via ADB"""
import subprocess
import shutil
import os
import re
import sys
from typing import Dict, List, Optional, Tuple

class ADBManager:
    def __init__(self, custom_adb_path: Optional[str] = None):
        self.adb_path = self._find_adb(custom_adb_path)
        self._cached_resolutions: Dict[str, Tuple[int, int]] = {}

    def _find_adb(self, custom_path: Optional[str] = None) -> str:
        if custom_path and os.path.isfile(custom_path):
            return custom_path
        adb_in_path = shutil.which("adb")
        if adb_in_path:
            return adb_in_path
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        potential_paths = [
            os.path.join(base_dir, "tools", "platform-tools", "adb.exe" if sys.platform == "win32" else "adb"),
            os.path.join(base_dir, "tools", "scrcpy", "adb.exe" if sys.platform == "win32" else "adb"),
            os.path.join(base_dir, "tools", "adb.exe" if sys.platform == "win32" else "adb"),
        ]
        for path in potential_paths:
            if os.path.isfile(path):
                return path
        return "adb"

    def is_available(self) -> Tuple[bool, str]:
        try:
            res = subprocess.run([self.adb_path, "version"], stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, timeout=4)
            if res.returncode == 0:
                return True, res.stdout.strip().split("\\n")[0]
            return False, f"ADB exited: {res.stderr.strip()}"
        except Exception as e:
            return False, str(e)

    def run_command(self, args: List[str], serial: Optional[str] = None, timeout: int = 5) -> Tuple[int, str, str]:
        cmd = [self.adb_path]
        if serial:
            cmd.extend(["-s", serial])
        cmd.extend(args)
        try:
            res = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, timeout=timeout)
            return res.returncode, res.stdout, res.stderr
        except Exception as e:
            return -1, "", str(e)

    def list_devices(self) -> List[Dict[str, str]]:
        code, stdout, _ = self.run_command(["devices", "-l"], timeout=4)
        if code != 0:
            return []
        devices = []
        for line in stdout.strip().split("\\n")[1:]:
            line = line.strip()
            if not line:
                continue
            parts = re.split(r'\\s+', line)
            if len(parts) >= 2:
                serial, state = parts[0], parts[1]
                extra = {p.split(":", 1)[0]: p.split(":", 1)[1] for p in parts[2:] if ":" in p}
                devices.append({
                    "serial": serial, "state": state,
                    "model": extra.get("model", "").replace("_", " ") or serial,
                    "product": extra.get("product", ""), "device": extra.get("device", "")
                })
        return devices

    def get_device_info(self, serial: str) -> Dict[str, str]:
        info = {"serial": serial, "model": "Android Phone", "android_version": "14", "battery_level": "85%", "screen_width": "1080", "screen_height": "2400"}
        _, brand, _ = self.run_command(["shell", "getprop", "ro.product.brand"], serial=serial, timeout=3)
        _, model, _ = self.run_command(["shell", "getprop", "ro.product.model"], serial=serial, timeout=3)
        if brand.strip() and model.strip():
            info["model"] = f"{brand.strip().capitalize()} {model.strip()}"
        _, ver, _ = self.run_command(["shell", "getprop", "ro.build.version.release"], serial=serial, timeout=3)
        if ver.strip():
            info["android_version"] = ver.strip()
        res = self.get_screen_resolution(serial)
        info["screen_width"], info["screen_height"] = str(res[0]), str(res[1])
        _, batt, _ = self.run_command(["shell", "dumpsys", "battery"], serial=serial, timeout=3)
        m = re.search(r'level:\\s*(\\d+)', batt)
        if m:
            info["battery_level"] = f"{m.group(1)}%"
        return info

    def get_screen_resolution(self, serial: str) -> Tuple[int, int]:
        if serial in self._cached_resolutions:
            return self._cached_resolutions[serial]
        _, out, _ = self.run_command(["shell", "wm", "size"], serial=serial, timeout=3)
        m = re.search(r'(?:Physical|Override)\\s*size:\\s*(\\d+)x(\\d+)', out)
        if m:
            res = (int(m.group(1)), int(m.group(2)))
            self._cached_resolutions[serial] = res
            return res
        return (1080, 2400)

    def tap(self, serial: str, norm_x: float, norm_y: float) -> bool:
        w, h = self.get_screen_resolution(serial)
        rx = max(0, min(int(norm_x * w), w - 1))
        ry = max(0, min(int(norm_y * h), h - 1))
        code, _, _ = self.run_command(["shell", "input", "tap", str(rx), str(ry)], serial=serial, timeout=2)
        return code == 0

    def swipe(self, serial: str, norm_x1: float, norm_y1: float, norm_x2: float, norm_y2: float, duration_ms: int = 300) -> bool:
        w, h = self.get_screen_resolution(serial)
        rx1, ry1 = int(norm_x1 * w), int(norm_y1 * h)
        rx2, ry2 = int(norm_x2 * w), int(norm_y2 * h)
        code, _, _ = self.run_command(["shell", "input", "swipe", str(rx1), str(ry1), str(rx2), str(ry2), str(duration_ms)], serial=serial, timeout=3)
        return code == 0

    def long_press(self, serial: str, norm_x: float, norm_y: float, duration_ms: int = 750) -> bool:
        return self.swipe(serial, norm_x, norm_y, norm_x, norm_y, duration_ms=duration_ms)

    def keyevent(self, serial: str, keycode: int) -> bool:
        code, _, _ = self.run_command(["shell", "input", "keyevent", str(keycode)], serial=serial, timeout=2)
        return code == 0

    def type_text(self, serial: str, text: str) -> bool:
        for ch in text:
            if ch == " ":
                self.keyevent(serial, 62)
            elif ch in ("\\n", "\\r"):
                self.keyevent(serial, 66)
            elif ch == "\\b":
                self.keyevent(serial, 67)
            else:
                escaped = re.sub(r'([&;\`"\\'\\\\|*?~<>^()\\[\\]{}$])', r'\\\\\\1', ch)
                self.run_command(["shell", "input", "text", escaped], serial=serial, timeout=2)
        return True

    def capture_screenshot(self, serial: str) -> Optional[bytes]:
        cmd = [self.adb_path]
        if serial:
            cmd.extend(["-s", serial])
        cmd.extend(["exec-out", "screencap", "-p"])
        try:
            res = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=3)
            if res.returncode == 0 and len(res.stdout) > 100:
                return res.stdout
        except Exception:
            pass
        return None`
  },
  {
    path: 'backend/scrcpy_manager.py',
    category: 'backend',
    description: 'scrcpy process launcher, parameters configuration, and lifecycle management',
    content: `"""Scrcpy Manager - Manages scrcpy process lifecycle and parameters"""
import subprocess
import shutil
import os
import sys
import threading
from typing import Dict, Optional, Tuple

class ScrcpyManager:
    def __init__(self, custom_scrcpy_path: Optional[str] = None):
        self.scrcpy_path = self._find_scrcpy(custom_scrcpy_path)
        self.current_process: Optional[subprocess.Popen] = None
        self.active_serial: Optional[str] = None
        self.is_running: bool = False
        self._lock = threading.Lock()

    def _find_scrcpy(self, custom_path: Optional[str] = None) -> str:
        if custom_path and os.path.isfile(custom_path):
            return custom_path
        in_path = shutil.which("scrcpy")
        if in_path:
            return in_path
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        paths = [
            os.path.join(base_dir, "tools", "scrcpy", "scrcpy.exe" if sys.platform == "win32" else "scrcpy"),
            os.path.join(base_dir, "tools", "scrcpy.exe" if sys.platform == "win32" else "scrcpy"),
            "C:\\\\scrcpy\\\\scrcpy.exe",
        ]
        for p in paths:
            if os.path.isfile(p):
                return p
        return "scrcpy"

    def is_available(self) -> Tuple[bool, str]:
        try:
            res = subprocess.run([self.scrcpy_path, "--version"], stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, timeout=4)
            if res.returncode == 0:
                return True, res.stdout.strip().split("\\n")[0]
            return False, f"scrcpy error: {res.stderr.strip()}"
        except Exception as e:
            return False, str(e)

    def start_scrcpy(self, serial: str, max_size: int = 1080, bit_rate: str = "8M", max_fps: int = 60) -> Tuple[bool, str]:
        with self._lock:
            if self.is_running and self.current_process and self.current_process.poll() is None:
                if self.active_serial == serial:
                    return True, "scrcpy is already active."
                self.stop_scrcpy()
            cmd = [self.scrcpy_path, "-s", serial, "--max-size", str(max_size), "--video-bit-rate", bit_rate, "--max-fps", str(max_fps), "--stay-awake"]
            try:
                self.current_process = subprocess.Popen(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True)
                self.active_serial = serial
                self.is_running = True
                return True, f"Started scrcpy for {serial}"
            except Exception as e:
                self.is_running = False
                self.current_process = None
                return False, str(e)

    def stop_scrcpy(self) -> Tuple[bool, str]:
        with self._lock:
            if self.current_process:
                try:
                    self.current_process.terminate()
                except Exception:
                    pass
                self.current_process = None
            self.is_running = False
            self.active_serial = None
            return True, "scrcpy stopped."

    def check_status(self) -> Dict[str, any]:
        with self._lock:
            if self.current_process:
                poll = self.current_process.poll()
                if poll is not None:
                    self.is_running = False
                    return {"running": False, "exit_code": poll}
                return {"running": True, "serial": self.active_serial, "pid": self.current_process.pid}
            return {"running": False, "serial": None}`
  },
  {
    path: 'backend/device_manager.py',
    category: 'backend',
    description: 'Background ADB polling daemon, USB disconnect/reconnect handler, and device state coordinator',
    content: `"""Device Manager - Coordinates device polling and reconnection handling"""
import threading
import time
from typing import Dict, List, Optional, Any
from .adb_manager import ADBManager
from .scrcpy_manager import ScrcpyManager

class DeviceManager:
    def __init__(self, adb: ADBManager, scrcpy: ScrcpyManager):
        self.adb = adb
        self.scrcpy = scrcpy
        self._lock = threading.Lock()
        self.running = True
        self.selected_serial: Optional[str] = None
        self.devices: List[Dict[str, Any]] = []
        self.active_device_info: Optional[Dict[str, Any]] = None
        self.last_status_message: str = "Scanning for Android device..."
        self.is_mirroring: bool = False
        self.poll_interval = 1.5

        self.poll_thread = threading.Thread(target=self._poll_loop, daemon=True)
        self.poll_thread.start()

    def _poll_loop(self):
        while self.running:
            try:
                available, _ = self.adb.is_available()
                if not available:
                    with self._lock:
                        self.devices = []
                        self.active_device_info = None
                        self.last_status_message = "ADB is not found. Check tools/ folder or PATH."
                    time.sleep(3)
                    continue

                raw_devices = self.adb.list_devices()
                current_serials = {d["serial"] for d in raw_devices}

                with self._lock:
                    self.devices = raw_devices
                    if self.selected_serial and self.selected_serial not in current_serials:
                        self.last_status_message = f"Device {self.selected_serial} disconnected."
                        self.selected_serial = None
                        self.active_device_info = None
                        self.is_mirroring = False
                        self.scrcpy.stop_scrcpy()

                    if not self.selected_serial and len(raw_devices) == 1:
                        target = raw_devices[0]
                        if target["state"] == "device":
                            self.selected_serial = target["serial"]
                            self.active_device_info = self.adb.get_device_info(self.selected_serial)
                            self.last_status_message = f"Connected to {self.active_device_info['model']}"
                        elif target["state"] == "unauthorized":
                            self.last_status_message = "Please accept 'Allow USB debugging' on phone."
                    elif not raw_devices:
                        self.last_status_message = "No Android device detected. Connect USB cable."
                        self.active_device_info = None
                        self.selected_serial = None
                        self.is_mirroring = False
            except Exception as e:
                with self._lock:
                    self.last_status_message = f"Error: {str(e)}"
            time.sleep(self.poll_interval)

    def select_device(self, serial: str) -> bool:
        with self._lock:
            target = next((d for d in self.devices if d["serial"] == serial), None)
            if target and target["state"] == "device":
                self.selected_serial = serial
                self.active_device_info = self.adb.get_device_info(serial)
                return True
            return False

    def start_mirror(self, max_size: int = 1080, bit_rate: str = "8M") -> Tuple[bool, str]:
        with self._lock:
            if not self.selected_serial or not self.active_device_info:
                return False, "Device is not ready."
            ok, msg = self.scrcpy.start_scrcpy(self.selected_serial, max_size=max_size, bit_rate=bit_rate)
            if ok: self.is_mirroring = True
            return ok, msg

    def stop_mirror(self) -> Tuple[bool, str]:
        with self._lock:
            ok, msg = self.scrcpy.stop_scrcpy()
            self.is_mirroring = False
            return ok, msg

    def get_state(self) -> Dict[str, Any]:
        with self._lock:
            adb_ok, adb_ver = self.adb.is_available()
            scrcpy_ok, scrcpy_ver = self.scrcpy.is_available()
            return {
                "adb": {"available": adb_ok, "version": adb_ver},
                "scrcpy": {"available": scrcpy_ok, "version": scrcpy_ver},
                "devices": self.devices,
                "selected_serial": self.selected_serial,
                "active_device": self.active_device_info,
                "is_mirroring": self.is_mirroring,
                "status_message": self.last_status_message,
            }`
  },
  {
    path: 'start.bat',
    category: 'scripts',
    description: '1-click Windows batch launcher with auto dependency install and browser open',
    content: `@echo off
setlocal enabledelayedexpansion
title Android USB Mirror - Launcher
echo ========================================================
echo          ANDROID USB WEB MIRROR & CONTROLLER
echo ========================================================

echo [1/5] Checking Python...
where python >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] Python not found in PATH. Install from python.org
    pause
    exit /b 1
)

echo [2/5] Checking ADB...
where adb >nul 2>&1
if %errorlevel% neq 0 (
    if exist "tools\\scrcpy\\adb.exe" set "PATH=%CD%\\tools\\scrcpy;!PATH!"
)

echo [3/5] Checking scrcpy...
where scrcpy >nul 2>&1
if %errorlevel% neq 0 (
    if exist "tools\\scrcpy\\scrcpy.exe" set "PATH=%CD%\\tools\\scrcpy;!PATH!"
)

echo [4/5] Preparing environment and requirements...
if not exist "venv\\Scripts\\activate.bat" python -m venv venv
call venv\\Scripts\\activate.bat
pip install -r requirements.txt --quiet

echo [5/5] Launching server on http://localhost:5000...
start "" /b cmd /c "timeout /t 2 /nobreak >nul && start http://localhost:5000"
python app.py
pause`
  },
  {
    path: 'stop.bat',
    category: 'scripts',
    description: 'Windows batch script to stop scrcpy and python server cleanly',
    content: `@echo off
echo Stopping Android USB Mirror...
taskkill /f /im scrcpy.exe >nul 2>&1
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":5000" ^| findstr "LISTENING"') do (
    taskkill /f /pid %%a >nul 2>&1
)
echo Stopped successfully.`
  },
  {
    path: 'requirements.txt',
    category: 'core',
    description: 'Python dependencies (Flask, flask-cors, Pillow, requests)',
    content: `Flask>=3.0.0\nflask-cors>=4.0.0\nPillow>=10.2.0\nrequests>=2.31.0`
  },
  {
    path: 'README.md',
    category: 'docs',
    description: 'Step-by-step setup guide and command instructions',
    content: `# Android USB Mirror\nComplete instructions for running on Windows PC over USB.`
  }
];
