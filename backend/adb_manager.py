"""
ADB Manager - Handles communication with Android devices via ADB
Provides device discovery, query metadata, input injection, and screen capture.
"""

import subprocess
import shutil
import os
import re
import sys
import platform
from typing import Dict, List, Optional, Tuple

class ADBManager:
    def __init__(self, custom_adb_path: Optional[str] = None):
        self.adb_path = self._find_adb(custom_adb_path)
        self._cached_resolutions: Dict[str, Tuple[int, int]] = {}

    def _find_adb(self, custom_path: Optional[str] = None) -> str:
        """Find the adb executable in PATH, tools folder, or common Android SDK locations."""
        if custom_path and os.path.isfile(custom_path):
            return custom_path

        # 1. Look in system PATH
        adb_in_path = shutil.which("adb")
        if adb_in_path:
            return adb_in_path

        # 2. Look in local project tools directory
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        potential_paths = [
            os.path.join(base_dir, "tools", "platform-tools", "adb.exe" if sys.platform == "win32" else "adb"),
            os.path.join(base_dir, "tools", "adb", "adb.exe" if sys.platform == "win32" else "adb"),
            os.path.join(base_dir, "tools", "adb.exe" if sys.platform == "win32" else "adb"),
            os.path.join(base_dir, "tools", "scrcpy", "adb.exe" if sys.platform == "win32" else "adb"),
        ]

        # 3. Look in standard Windows Android SDK directories
        if sys.platform == "win32":
            local_appdata = os.environ.get("LOCALAPPDATA", "")
            if local_appdata:
                potential_paths.append(
                    os.path.join(local_appdata, "Android", "Sdk", "platform-tools", "adb.exe")
                )
            program_files = os.environ.get("ProgramFiles", "C:\\Program Files")
            potential_paths.append(
                os.path.join(program_files, "Android", "platform-tools", "adb.exe")
            )

        for path in potential_paths:
            if os.path.isfile(path):
                return path

        return "adb"  # Default fallback

    def is_available(self) -> Tuple[bool, str]:
        """Check if ADB executable exists and is runnable."""
        try:
            result = subprocess.run(
                [self.adb_path, "version"],
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
                text=True,
                timeout=4,
                creationflags=subprocess.CREATE_NO_WINDOW if sys.platform == "win32" else 0
            )
            if result.returncode == 0:
                first_line = result.stdout.strip().split("\n")[0]
                return True, first_line
            return False, f"ADB exited with code {result.returncode}: {result.stderr.strip()}"
        except FileNotFoundError:
            return False, "ADB binary not found. Please install ADB or place platform-tools in the tools/ folder."
        except Exception as e:
            return False, str(e)

    def run_command(self, args: List[str], serial: Optional[str] = None, timeout: int = 5) -> Tuple[int, str, str]:
        """Execute an arbitrary ADB command."""
        cmd = [self.adb_path]
        if serial:
            cmd.extend(["-s", serial])
        cmd.extend(args)

        try:
            result = subprocess.run(
                cmd,
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
                text=True,
                timeout=timeout,
                creationflags=subprocess.CREATE_NO_WINDOW if sys.platform == "win32" else 0
            )
            return result.returncode, result.stdout, result.stderr
        except subprocess.TimeoutExpired:
            return -1, "", "Command timed out"
        except Exception as e:
            return -1, "", str(e)

    def list_devices(self) -> List[Dict[str, str]]:
        """List all connected Android devices with detailed status."""
        code, stdout, stderr = self.run_command(["devices", "-l"], timeout=4)
        if code != 0:
            return []

        devices = []
        lines = stdout.strip().split("\n")
        # Line 0 is usually 'List of devices attached'
        for line in lines[1:]:
            line = line.strip()
            if not line:
                continue

            parts = re.split(r'\s+', line)
            if len(parts) >= 2:
                serial = parts[0]
                state = parts[1]

                # Parse extra props like model:Pixel_6a device:bluejay
                extra_info = {}
                for part in parts[2:]:
                    if ":" in part:
                        k, v = part.split(":", 1)
                        extra_info[k] = v

                model = extra_info.get("model", "").replace("_", " ")
                product = extra_info.get("product", "")
                dev_name = extra_info.get("device", "")

                devices.append({
                    "serial": serial,
                    "state": state,  # 'device', 'unauthorized', 'offline', etc.
                    "model": model or serial,
                    "product": product,
                    "device": dev_name,
                })

        return devices

    def get_device_info(self, serial: str) -> Dict[str, str]:
        """Fetch model, Android OS version, battery level, and screen size for a specific device."""
        info = {
            "serial": serial,
            "model": "Unknown Android Device",
            "android_version": "Unknown",
            "battery_level": "N/A",
            "screen_width": "1080",
            "screen_height": "2400",
            "screen_density": "420",
        }

        # 1. Model & Brand
        _, brand, _ = self.run_command(["shell", "getprop", "ro.product.brand"], serial=serial, timeout=3)
        _, model, _ = self.run_command(["shell", "getprop", "ro.product.model"], serial=serial, timeout=3)
        brand = brand.strip()
        model = model.strip()
        if brand and model:
            info["model"] = f"{brand.capitalize()} {model}"
        elif model:
            info["model"] = model

        # 2. Android Version
        _, ver, _ = self.run_command(["shell", "getprop", "ro.build.version.release"], serial=serial, timeout=3)
        if ver.strip():
            info["android_version"] = ver.strip()

        # 3. Screen Resolution
        res = self.get_screen_resolution(serial)
        if res:
            info["screen_width"] = str(res[0])
            info["screen_height"] = str(res[1])

        # 4. Battery Level
        _, batt, _ = self.run_command(["shell", "dumpsys", "battery"], serial=serial, timeout=3)
        match = re.search(r'level:\s*(\d+)', batt)
        if match:
            info["battery_level"] = f"{match.group(1)}%"

        return info

    def get_screen_resolution(self, serial: str) -> Tuple[int, int]:
        """Get physical screen resolution (width, height) of the device."""
        if serial in self._cached_resolutions:
            return self._cached_resolutions[serial]

        _, out, _ = self.run_command(["shell", "wm", "size"], serial=serial, timeout=3)
        # Output format: "Physical size: 1080x2400" or "Override size: 1080x2400"
        match = re.search(r'(?:Physical|Override)\s*size:\s*(\d+)x(\d+)', out)
        if match:
            w, h = int(match.group(1)), int(match.group(2))
            self._cached_resolutions[serial] = (w, h)
            return (w, h)

        # Fallback default
        return (1080, 2400)

    # ---------------- Input Injection ----------------

    def tap(self, serial: str, norm_x: float, norm_y: float) -> bool:
        """Tap at normalized coordinates (0.0 to 1.0) or absolute coordinates."""
        width, height = self.get_screen_resolution(serial)
        real_x = int(norm_x * width) if norm_x <= 1.0 else int(norm_x)
        real_y = int(norm_y * height) if norm_y <= 1.0 else int(norm_y)

        # Clamp within screen bounds
        real_x = max(0, min(real_x, width - 1))
        real_y = max(0, min(real_y, height - 1))

        code, _, _ = self.run_command(["shell", "input", "tap", str(real_x), str(real_y)], serial=serial, timeout=2)
        return code == 0

    def swipe(self, serial: str, norm_x1: float, norm_y1: float, norm_x2: float, norm_y2: float, duration_ms: int = 300) -> bool:
        """Perform swipe/drag from (x1, y1) to (x2, y2)."""
        width, height = self.get_screen_resolution(serial)
        real_x1 = int(norm_x1 * width) if norm_x1 <= 1.0 else int(norm_x1)
        real_y1 = int(norm_y1 * height) if norm_y1 <= 1.0 else int(norm_y1)
        real_x2 = int(norm_x2 * width) if norm_x2 <= 1.0 else int(norm_x2)
        real_y2 = int(norm_y2 * height) if norm_y2 <= 1.0 else int(norm_y2)

        code, _, _ = self.run_command(
            ["shell", "input", "swipe", str(real_x1), str(real_y1), str(real_x2), str(real_y2), str(duration_ms)],
            serial=serial,
            timeout=3
        )
        return code == 0

    def long_press(self, serial: str, norm_x: float, norm_y: float, duration_ms: int = 750) -> bool:
        """Perform long press at normalized coordinate."""
        return self.swipe(serial, norm_x, norm_y, norm_x, norm_y, duration_ms=duration_ms)

    def keyevent(self, serial: str, keycode: int) -> bool:
        """Send an Android keyevent code."""
        code, _, _ = self.run_command(["shell", "input", "keyevent", str(keycode)], serial=serial, timeout=2)
        return code == 0

    def type_text(self, serial: str, text: str) -> bool:
        """Send keyboard text to Android, properly escaping special characters."""
        if not text:
            return True

        # Process characters: Android 'input text' requires escaping spaces and specials
        # Or if single character like Backspace / Enter, send keyevent
        for ch in text:
            if ch == " ":
                self.keyevent(serial, 62)  # KEYCODE_SPACE
            elif ch == "\n" or ch == "\r":
                self.keyevent(serial, 66)  # KEYCODE_ENTER
            elif ch == "\t":
                self.keyevent(serial, 61)  # KEYCODE_TAB
            elif ch == "\b":
                self.keyevent(serial, 67)  # KEYCODE_DEL
            else:
                # Escape shell characters
                escaped = re.sub(r'([&;`"\'\\|*?~<>^()\[\]{}$])', r'\\\1', ch)
                self.run_command(["shell", "input", "text", escaped], serial=serial, timeout=2)
        return True

    def capture_screenshot(self, serial: str) -> Optional[bytes]:
        """Capture live high-speed raw PNG screenshot from device."""
        cmd = [self.adb_path]
        if serial:
            cmd.extend(["-s", serial])
        cmd.extend(["exec-out", "screencap", "-p"])

        try:
            result = subprocess.run(
                cmd,
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
                timeout=3,
                creationflags=subprocess.CREATE_NO_WINDOW if sys.platform == "win32" else 0
            )
            if result.returncode == 0 and len(result.stdout) > 100:
                return result.stdout
            return None
        except Exception:
            return None
