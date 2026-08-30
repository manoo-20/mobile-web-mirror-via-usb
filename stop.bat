@echo off
title Android USB Mirror - Shutdown
echo ========================================================
echo          STOPPING ANDROID USB WEB MIRROR
echo ========================================================
echo.

echo Terminating running scrcpy processes...
taskkill /f /im scrcpy.exe >nul 2>&1

echo Terminating Python server processes...
for /f "tokens=5" %%a in ('netstat -aon ^| findstr ":5000" ^| findstr "LISTENING"') do (
    taskkill /f /pid %%a >nul 2>&1
)

echo Android USB Mirror stopped successfully.
timeout /t 2 >nul
