"""
Android Web Mirror - Main Flask Application Server
Provides HTTP REST endpoints and live video streaming for browser-based Android control.
"""

import os
import sys
import time
from typing import Generator
from flask import Flask, render_template, request, jsonify, Response, send_from_directory
from flask_cors import CORS

from backend.adb_manager import ADBManager
from backend.scrcpy_manager import ScrcpyManager
from backend.device_manager import DeviceManager

app = Flask(__name__, template_folder="templates", static_folder="static")
CORS(app)

# Initialize core managers
adb_mgr = ADBManager()
scrcpy_mgr = ScrcpyManager()
device_mgr = DeviceManager(adb=adb_mgr, scrcpy=scrcpy_mgr)

# Standard Android Keycode Lookup
KEYCODES = {
    "HOME": 3,
    "BACK": 4,
    "POWER": 26,
    "VOLUME_UP": 24,
    "VOLUME_DOWN": 25,
    "RECENTS": 187,
    "APP_SWITCH": 187,
    "ENTER": 66,
    "DEL": 67,
    "BACKSPACE": 67,
    "TAB": 61,
    "ESCAPE": 111,
    "MENU": 82,
}

@app.route("/")
def index():
    """Render main web dashboard."""
    return render_template("index.html")

@app.route("/api/status", methods=["GET"])
def get_status():
    """Return device connection, tool availability, and mirroring state."""
    state = device_mgr.get_state()
    return jsonify(state)

@app.route("/api/select_device", methods=["POST"])
def select_device():
    """Switch active device by serial number."""
    data = request.get_json(silent=True) or {}
    serial = data.get("serial")
    if not serial:
        return jsonify({"success": False, "error": "Serial is required"}), 400

    ok = device_mgr.select_device(serial)
    return jsonify({"success": ok, "serial": serial})

@app.route("/api/start_mirror", methods=["POST"])
def start_mirror():
    """Launch scrcpy mirroring process for active device."""
    data = request.get_json(silent=True) or {}
    max_size = int(data.get("max_size", 1080))
    bit_rate = str(data.get("bit_rate", "8M"))

    ok, msg = device_mgr.start_mirror(max_size=max_size, bit_rate=bit_rate)
    return jsonify({"success": ok, "message": msg})

@app.route("/api/stop_mirror", methods=["POST"])
def stop_mirror():
    """Stop active mirroring process."""
    ok, msg = device_mgr.stop_mirror()
    return jsonify({"success": ok, "message": msg})

# ---------------- Interactive Controls ----------------

@app.route("/api/tap", methods=["POST"])
def tap():
    """Handle mouse tap/click inside screen canvas."""
    data = request.get_json(silent=True) or {}
    serial = device_mgr.selected_serial
    if not serial:
        return jsonify({"success": False, "error": "No device connected"}), 400

    x = float(data.get("x", 0.5))
    y = float(data.get("y", 0.5))

    ok = adb_mgr.tap(serial, x, y)
    return jsonify({"success": ok})

@app.route("/api/swipe", methods=["POST"])
def swipe():
    """Handle mouse drag / swipe inside screen canvas."""
    data = request.get_json(silent=True) or {}
    serial = device_mgr.selected_serial
    if not serial:
        return jsonify({"success": False, "error": "No device connected"}), 400

    x1 = float(data.get("x1", 0.5))
    y1 = float(data.get("y1", 0.5))
    x2 = float(data.get("x2", 0.5))
    y2 = float(data.get("y2", 0.5))
    duration = int(data.get("duration_ms", 300))

    ok = adb_mgr.swipe(serial, x1, y1, x2, y2, duration_ms=duration)
    return jsonify({"success": ok})

@app.route("/api/long_press", methods=["POST"])
def long_press():
    """Handle mouse long press."""
    data = request.get_json(silent=True) or {}
    serial = device_mgr.selected_serial
    if not serial:
        return jsonify({"success": False, "error": "No device connected"}), 400

    x = float(data.get("x", 0.5))
    y = float(data.get("y", 0.5))
    duration = int(data.get("duration_ms", 750))

    ok = adb_mgr.long_press(serial, x, y, duration_ms=duration)
    return jsonify({"success": ok})

@app.route("/api/keyevent", methods=["POST"])
def keyevent():
    """Send Android navigation or hardware button keyevent."""
    data = request.get_json(silent=True) or {}
    serial = device_mgr.selected_serial
    if not serial:
        return jsonify({"success": False, "error": "No device connected"}), 400

    key = data.get("key", "").upper()
    keycode = data.get("keycode")

    if keycode is None and key in KEYCODES:
        keycode = KEYCODES[key]

    if keycode is None:
        return jsonify({"success": False, "error": f"Unknown key or keycode: {key}"}), 400

    ok = adb_mgr.keyevent(serial, int(keycode))
    return jsonify({"success": ok, "keycode": keycode})

@app.route("/api/text", methods=["POST"])
def send_text():
    """Send text string to Android phone."""
    data = request.get_json(silent=True) or {}
    serial = device_mgr.selected_serial
    if not serial:
        return jsonify({"success": False, "error": "No device connected"}), 400

    text = data.get("text", "")
    ok = adb_mgr.type_text(serial, text)
    return jsonify({"success": ok})

# ---------------- Live Screen Stream ----------------

@app.route("/api/screenshot")
def screenshot():
    """Get single high-resolution screenshot frame."""
    serial = device_mgr.selected_serial
    if not serial:
        return ("No device connected", 404)

    raw_png = adb_mgr.capture_screenshot(serial)
    if not raw_png:
        return ("Capture failed", 500)

    return Response(raw_png, mimetype="image/png", headers={"Cache-Control": "no-cache, no-store, must-revalidate"})

def generate_mjpeg_stream() -> Generator[bytes, None, None]:
    """Yield MJPEG multipart stream for live web browser display."""
    while True:
        serial = device_mgr.selected_serial
        if serial:
            raw_png = adb_mgr.capture_screenshot(serial)
            if raw_png:
                yield (b"--frame\r\n"
                       b"Content-Type: image/png\r\n\r\n" + raw_png + b"\r\n")
            else:
                time.sleep(0.1)
        else:
            time.sleep(0.5)

@app.route("/video_feed")
def video_feed():
    """MJPEG stream endpoint for <img src="/video_feed"> or canvas streaming."""
    return Response(
        generate_mjpeg_stream(),
        mimetype="multipart/x-mixed-replace; boundary=frame"
    )

if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    print(f"=======================================================")
    print(f" Android USB Mirror running at: http://localhost:{port}")
    print(f"=======================================================")
    app.run(host="0.0.0.0", port=port, debug=False, threaded=True)
