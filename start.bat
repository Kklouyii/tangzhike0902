@echo off
cd /d "%~dp0"
title Weijian Campus - Local Server

where node >nul 2>nul
if errorlevel 1 (
  echo [ERROR] Node.js not found. Please install Node.js 24 first.
  pause
  exit /b 1
)

netstat -ano | findstr /R /C:"^ *TCP.*:3000 .*LISTENING" >nul
if not errorlevel 1 (
  echo [INFO] Server is already running. Opening browser...
  start "" http://localhost:3000
  exit /b 0
)

if not exist "node_modules\express" (
  echo [1/3] Installing dependencies for the first run...
  call npm install
  if errorlevel 1 (
    echo [ERROR] npm install failed. Please check your network.
    pause
    exit /b 1
  )
)

if not exist "backend\data\app.db" (
  echo [2/3] Initializing database...
  call npm run init-db
  if errorlevel 1 (
    echo [ERROR] Database initialization failed.
    pause
    exit /b 1
  )
)

echo [3/3] Starting server: http://localhost:3000
start "" powershell -NoProfile -WindowStyle Hidden -Command "Start-Sleep -Seconds 2; Start-Process 'http://localhost:3000'"
call npm start

echo.
echo Server stopped. Press any key to close.
pause >nul
