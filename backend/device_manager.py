"""
Device Manager - Coordinates device polling, health state, and reconnection handling.
"""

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
        self.last_status_message: str = "Initializing system..."
        self.is_mirroring: bool = False
        self.poll_interval = 1.5

        # Background polling thread
        self.poll_thread = threading.Thread(target=self._poll_loop, daemon=True)
        self.poll_thread.start()

    def _poll_loop(self):
        """Continuous background loop checking ADB device list and connection changes."""
        last_known_serials = set()

        while self.running:
            try:
                available, msg = self.adb.is_available()
                if not available:
                    with self._lock:
                        self.devices = []
                        self.active_device_info = None
                        self.last_status_message = "ADB is not installed or found. Please check setup instructions."
                    time.sleep(self.poll_interval * 2)
                    continue

                raw_devices = self.adb.list_devices()
                current_serials = {d["serial"] for d in raw_devices}

                with self._lock:
                    self.devices = raw_devices

                    # Check if selected device disconnected
                    if self.selected_serial and self.selected_serial not in current_serials:
                        self.last_status_message = f"Device {self.selected_serial} disconnected."
                        self.selected_serial = None
                        self.active_device_info = None
                        self.is_mirroring = False
                        self.scrcpy.stop_scrcpy()

                    # Auto-select single device if none selected
                    if not self.selected_serial and len(raw_devices) == 1:
                        target = raw_devices[0]
                        if target["state"] == "device":
                            self.selected_serial = target["serial"]
                            self.active_device_info = self.adb.get_device_info(self.selected_serial)
                            self.last_status_message = f"Connected to {self.active_device_info['model']} ({self.selected_serial})"
                        elif target["state"] == "unauthorized":
                            self.last_status_message = "Please accept the 'Allow USB debugging' authorization dialog on your phone."
                        elif target["state"] == "offline":
                            self.last_status_message = "Device is offline. Try reconnecting the USB cable."

                    # Update info if device is selected and verified
                    elif self.selected_serial:
                        curr = next((d for d in raw_devices if d["serial"] == self.selected_serial), None)
                        if curr:
                            if curr["state"] == "device":
                                if not self.active_device_info:
                                    self.active_device_info = self.adb.get_device_info(self.selected_serial)
                            elif curr["state"] == "unauthorized":
                                self.active_device_info = None
                                self.last_status_message = "Device unauthorized. Tap 'Allow' on the phone screen."
                            elif curr["state"] == "offline":
                                self.active_device_info = None
                                self.last_status_message = "Device is offline. Reconnect USB cable."

                    # No devices connected
                    if not raw_devices:
                        self.last_status_message = "No Android device detected. Connect your phone using USB and enable USB debugging."
                        self.active_device_info = None
                        self.selected_serial = None
                        self.is_mirroring = False

                    # Check scrcpy status
                    scrcpy_stat = self.scrcpy.check_status()
                    if not scrcpy_stat["running"] and self.is_mirroring:
                        self.is_mirroring = False

                last_known_serials = current_serials

            except Exception as e:
                with self._lock:
                    self.last_status_message = f"Polling error: {str(e)}"

            time.sleep(self.poll_interval)

    def select_device(self, serial: str) -> bool:
        """Explicitly switch selected device."""
        with self._lock:
            target = next((d for d in self.devices if d["serial"] == serial), None)
            if target:
                self.selected_serial = serial
                if target["state"] == "device":
                    self.active_device_info = self.adb.get_device_info(serial)
                    self.last_status_message = f"Selected {self.active_device_info['model']} ({serial})"
                else:
                    self.active_device_info = None
                    self.last_status_message = f"Device state is '{target['state']}'."
                return True
            return False

    def start_mirror(self, max_size: int = 1080, bit_rate: str = "8M") -> Tuple[bool, str]:
        """Start mirroring for currently selected device."""
        with self._lock:
            if not self.selected_serial:
                return False, "No Android device selected."
            if not self.active_device_info:
                return False, "Device is not ready or unauthorized."

            ok, msg = self.scrcpy.start_scrcpy(self.selected_serial, max_size=max_size, bit_rate=bit_rate)
            if ok:
                self.is_mirroring = True
            return ok, msg

    def stop_mirror(self) -> Tuple[bool, str]:
        """Stop mirroring."""
        with self._lock:
            ok, msg = self.scrcpy.stop_scrcpy()
            self.is_mirroring = False
            return ok, msg

    def get_state(self) -> Dict[str, Any]:
        """Return full snapshot of device manager state."""
        with self._lock:
            adb_ok, adb_ver = self.adb.is_available()
            scrcpy_ok, scrcpy_ver = self.scrcpy.is_available()

            return {
                "adb": {
                    "available": adb_ok,
                    "version": adb_ver,
                },
                "scrcpy": {
                    "available": scrcpy_ok,
                    "version": scrcpy_ver,
                },
                "devices": self.devices,
                "selected_serial": self.selected_serial,
                "active_device": self.active_device_info,
                "is_mirroring": self.is_mirroring,
                "status_message": self.last_status_message,
            }
