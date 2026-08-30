# Android USB Mirror

A lightweight, high-performance Windows application that provides a modern **web-based interface** for mirroring and controlling your Android phone connected over USB. Powered by official **ADB** and **scrcpy**.

---

## ⚡ Quick Start (Under 1 Minute)

### STEP 1
Enable **Developer Options** and **USB debugging** on your Android phone:
- Go to *Settings* → *About Phone* → Tap *Build Number* 7 times.
- Go to *Settings* → *Developer Options* → Turn ON **USB Debugging**.

### STEP 2
Connect your Android phone to your Windows PC using a USB cable.

### STEP 3
Accept the **"Allow USB debugging?"** prompt on your phone screen (check *Always allow from this computer*).

### STEP 4
Double-click **`start.bat`**.
*(The script checks Python/ADB/scrcpy, installs dependencies into a virtual environment, launches the backend, and opens your browser automatically at `http://localhost:5000`)*.

### STEP 5
In the web dashboard, your phone will be detected automatically. Click **`START MIRRORING`**.

---

## 🎮 How to Interact from the Web Page

| Action | Control in Web Browser |
|---|---|
| **Tap / Click** | Click anywhere on the mirrored phone screen |
| **Swipe / Drag** | Click and drag in any direction |
| **Long Press** | Click and hold for 0.7s |
| **Scroll** | Use mouse scroll wheel inside the phone viewport |
| **Type Keyboard** | Focus on the phone screen and type directly, or paste text in the Text Injection box |
| **Hardware Buttons** | Click **Back**, **Home**, **Recent**, **Power**, **Vol +**, or **Vol -** |

---

## 🛠️ Prerequisites & Tools Setup

1. **Python 3.11+**: [Download Python](https://www.python.org/downloads/) *(make sure to check "Add Python to PATH")*.
2. **scrcpy & ADB**:
   - Download official Windows release from [Genymobile/scrcpy Releases](https://github.com/Genymobile/scrcpy/releases).
   - Extract the downloaded `scrcpy-win64-v...` folder.
   - Either add it to your Windows PATH, or extract files directly into the `tools/scrcpy/` folder inside this project.

---

## 📁 Project Architecture

```
Windows PC
  ↓
Local Web Browser (http://localhost:5000)
  ↓
Flask Backend (app.py)
  ↓
backend/adb_manager.py & backend/scrcpy_manager.py
  ↓
ADB + scrcpy
  ↓ USB
Android Phone
```

### Folder Structure
```
android-web-mirror/
├── app.py                     # Main Flask server & REST API
├── requirements.txt           # Python package dependencies
├── start.bat                  # 1-click Windows launcher
├── stop.bat                   # Clean shutdown script
├── README.md                  # Quick start guide
├── backend/
│   ├── adb_manager.py         # ADB query, touch/swipe injection, keyevents
│   ├── scrcpy_manager.py      # scrcpy process management & parameters
│   └── device_manager.py      # Auto-polling, reconnect handling & state
├── templates/
│   └── index.html             # Responsive HTML5 web dashboard
├── static/
│   ├── style.css              # Modern dark slate UI theme
│   └── app.js                 # Input translation & live state updates
└── tools/
    └── README.md              # Instructions for bundling or locating binaries
```

---

## 🛑 How to Stop
Run **`stop.bat`** to terminate all active mirror sessions and the Flask server cleanly.
