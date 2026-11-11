@echo off
:: start_server.bat – Start the Flask file-download server
:: Double-click this file OR run it from Command Prompt.

cd /d "%~dp0"
echo ============================================================
echo   Personal File Download Server
echo   Files served from: %~dp0shared_files\
echo   Local URL: http://localhost:5000
echo ============================================================
echo.
echo Place files you want to share into the "shared_files" folder.
echo Press Ctrl+C to stop the server.
echo.
python app.py
pause
