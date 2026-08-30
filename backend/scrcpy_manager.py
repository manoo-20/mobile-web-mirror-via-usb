"""
Scrcpy Manager - Manages scrcpy process lifecycle and parameters
Provides scrcpy detection, process control, and live streaming capabilities.
"""

import subprocess
import shutil
import os
import sys
import threading
import time
from typing import Dict, Optional, Tuple, List

class ScrcpyManager:
    def __init__(self, custom_scrcpy_path: Optional[str] = None):
        self.scrcpy_path = self._find_scrcpy(custom_scrcpy_path)
        self.current_process: Optional[subprocess.Popen] = None
        self.active_serial: Optional[str] = None
        self.is_running: bool = False
        self._lock = threading.Lock()

    def _find_scrcpy(self, custom_path: Optional[str] = None) -> str:
        """Locate scrcpy binary on Windows or Linux."""
        if custom_path and os.path.isfile(custom_path):
            return custom_path

        # 1. Look in PATH
        in_path = shutil.which("scrcpy")
        if in_path:
            return in_path

        # 2. Look in local tools directory
        base_dir = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        potential_paths = [
            os.path.join(base_dir, "tools", "scrcpy", "scrcpy.exe" if sys.platform == "win32" else "scrcpy"),
            os.path.join(base_dir, "tools", "scrcpy.exe" if sys.platform == "win32" else "scrcpy"),
            "C:\\scrcpy\\scrcpy.exe",
            "C:\\tools\\scrcpy\\scrcpy.exe",
        ]

        if sys.platform == "win32":
            program_files = os.environ.get("ProgramFiles", "C:\\Program Files")
            potential_paths.append(os.path.join(program_files, "scrcpy", "scrcpy.exe"))

        for p in potential_paths:
            if os.path.isfile(p):
                return p

        return "scrcpy"

    def is_available(self) -> Tuple[bool, str]:
        """Check if scrcpy is installed and runnable."""
        try:
            res = subprocess.run(
                [self.scrcpy_path, "--version"],
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
                text=True,
                timeout=4,
                creationflags=subprocess.CREATE_NO_WINDOW if sys.platform == "win32" else 0
            )
            if res.returncode == 0:
                first_line = res.stdout.strip().split("\n")[0]
                return True, first_line
            return False, f"scrcpy exited with code {res.returncode}: {res.stderr.strip()}"
        except FileNotFoundError:
            return False, "scrcpy binary not found. Please install scrcpy or extract scrcpy-win64 to the tools/scrcpy folder."
        except Exception as e:
            return False, str(e)

    def start_scrcpy(
        self,
        serial: str,
        max_size: int = 1080,
        bit_rate: str = "8M",
        max_fps: int = 60,
        stay_awake: bool = True,
        turn_screen_off: bool = False,
        window_title: str = "Android USB Mirror"
    ) -> Tuple[bool, str]:
        """Launch scrcpy with optimal parameters."""
        with self._lock:
            if self.is_running and self.current_process and self.current_process.poll() is None:
                if self.active_serial == serial:
                    return True, "scrcpy is already running for this device."
                self.stop_scrcpy()

            cmd = [
                self.scrcpy_path,
                "-s", serial,
                "--max-size", str(max_size),
                "--video-bit-rate", bit_rate,
                "--max-fps", str(max_fps),
                "--window-title", f"{window_title} ({serial})"
            ]

            if stay_awake:
                cmd.append("--stay-awake")
            if turn_screen_off:
                cmd.append("--turn-screen-off")

            try:
                self.current_process = subprocess.Popen(
                    cmd,
                    stdout=subprocess.PIPE,
                    stderr=subprocess.PIPE,
                    text=True
                )
                self.active_serial = serial
                self.is_running = True
                return True, f"Started scrcpy for device {serial}"
            except Exception as e:
                self.is_running = False
                self.current_process = None
                return False, f"Failed to start scrcpy: {str(e)}"

    def stop_scrcpy(self) -> Tuple[bool, str]:
        """Terminate the active scrcpy process."""
        with self._lock:
            if self.current_process:
                try:
                    self.current_process.terminate()
                    try:
                        self.current_process.wait(timeout=2)
                    except subprocess.TimeoutExpired:
                        self.current_process.kill()
                except Exception:
                    pass
                self.current_process = None

            self.is_running = False
            self.active_serial = None
            return True, "scrcpy stopped."

    def check_status(self) -> Dict[str, any]:
        """Check current scrcpy process state."""
        with self._lock:
            if self.current_process:
                poll = self.current_process.poll()
                if poll is not None:
                    self.is_running = False
                    err = ""
                    try:
                        _, err = self.current_process.communicate(timeout=0.2)
                    except Exception:
                        pass
                    return {
                        "running": False,
                        "exit_code": poll,
                        "error": err.strip() if err else "Process terminated"
                    }
                return {
                    "running": True,
                    "serial": self.active_serial,
                    "pid": self.current_process.pid
                }
            return {
                "running": False,
                "serial": None
            }
