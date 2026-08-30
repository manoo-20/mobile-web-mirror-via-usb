# Tools Directory

This folder can hold local copies of the official `adb.exe` and `scrcpy.exe` binaries so you don't need to configure Windows environment variables.

### Recommended Setup:
1. Download official `scrcpy-win64` from [https://github.com/Genymobile/scrcpy/releases](https://github.com/Genymobile/scrcpy/releases)
2. Extract the contents into `tools/scrcpy/` such that:
   - `tools/scrcpy/scrcpy.exe`
   - `tools/scrcpy/adb.exe`
   - `tools/scrcpy/scrcpy-server`
3. `start.bat` and `backend/adb_manager.py` will automatically detect and prioritize these binaries.
