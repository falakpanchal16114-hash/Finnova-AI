@echo off
cd /d "%~dp0"
start "Backend" cmd /k "cd backend && .venv\Scripts\python.exe app.py"
start "Frontend" cmd /k "npm.cmd run dev -- --host 127.0.0.1 --port 5174"
timeout /t 5 >nul
start http://127.0.0.1:5174