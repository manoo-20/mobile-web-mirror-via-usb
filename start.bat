@echo off
setlocal enabledelayedexpansion

title Android USB Mirror - Launcher
echo ========================================================
echo          ANDROID USB WEB MIRROR & CONTROLLER
echo ========================================================
echo.

:: 1. Check Python installation
echo [1/5] Checking Python installation...
where python >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] Python is not installed or not in your system PATH.
    echo Please install Python 3.11+ from https://www.python.org/downloads/
    echo Make sure to check "Add Python to PATH" during installation.
    pause
    exit /b 1
)
python --version

:: 2. Check ADB availability
echo.
echo [2/5] Checking ADB (Android Debug Bridge)...
where adb >nul 2>&1
if %errorlevel% neq 0 (
    if exist "tools\platform-tools\adb.exe" (
        echo Found local ADB in tools\platform-tools\
        set "PATH=%CD%\tools\platform-tools;!PATH!"
    ) else if exist "tools\scrcpy\adb.exe" (
        echo Found local ADB in tools\scrcpy\
        set "PATH=%CD%\tools\scrcpy;!PATH!"
    ) else (
        echo [WARNING] ADB not detected in PATH or tools\ folder.
        echo If you have scrcpy installed, extract it to tools\scrcpy\ or install Android platform-tools.
    )
) else (
    echo ADB is available in system PATH.
)

:: 3. Check scrcpy availability
echo.
echo [3/5] Checking scrcpy...
where scrcpy >nul 2>&1
if %errorlevel% neq 0 (
    if exist "tools\scrcpy\scrcpy.exe" (
        echo Found local scrcpy in tools\scrcpy\
        set "PATH=%CD%\tools\scrcpy;!PATH!"
    ) else if exist "C:\scrcpy\scrcpy.exe" (
        echo Found scrcpy in C:\scrcpy\
        set "PATH=C:\scrcpy;!PATH!"
    ) else (
        echo [WARNING] scrcpy not detected in PATH or tools\scrcpy\.
        echo Download official scrcpy from: https://github.com/Genymobile/scrcpy/releases
    )
) else (
    echo scrcpy is available in system PATH.
)

:: 4. Setup Python Virtual Environment and Dependencies
echo.
echo [4/5] Checking Python dependencies...
if not exist "venv\Scripts\activate.bat" (
    echo Creating Python virtual environment (venv)...
    python -m venv venv
)

call venv\Scripts\activate.bat
echo Installing / verifying requirements from requirements.txt...
pip install -r requirements.txt --quiet

:: 5. Launch Application and Web Browser
echo.
echo [5/5] Starting Android USB Mirror Web Server on http://localhost:5000...
echo.
echo --------------------------------------------------------
echo 1. Connect your Android phone to this PC with a USB cable.
echo 2. Make sure USB Debugging is turned ON in Developer Options.
echo 3. Tap "Allow USB debugging" on the prompt on your phone.
echo --------------------------------------------------------
echo.

:: Open default browser after 2 seconds in background
start "" /b cmd /c "timeout /t 2 /nobreak >nul && start http://localhost:5000"

:: Start the Flask app
python app.py

pause
