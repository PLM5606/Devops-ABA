@echo off
setlocal
cd /d "%~dp0"

where docker >nul 2>&1
if errorlevel 1 (
  echo Docker is not installed or not in PATH.
  echo Install Docker Desktop for Windows first, then try again.
  pause
  exit /b 1
)

docker info >nul 2>&1
if errorlevel 1 (
  echo Docker Desktop is not running. Start Docker Desktop and wait until it is ready.
  pause
  exit /b 1
)

echo Building and starting SeatSync DevOps stack (MongoDB Replica Set, Auto-Seed, Backend, Nginx Frontend, Prometheus, Grafana)...
docker compose up -d --build
if errorlevel 1 (
  echo Docker Compose startup failed. Check the messages above.
  pause
  exit /b 1
)

echo.
echo SeatSync DevOps stack is starting!
echo   Frontend (Nginx):   http://localhost:8080
echo   Backend Health:     http://localhost:8080/health
echo   API Diagnostics:    http://localhost:8080/api/diagnostics
echo   Backend Metrics:    http://localhost:5000/metrics
echo   Prometheus UI:      http://localhost:9090
echo   Grafana Dashboard:  http://localhost:3000  (auto-loaded; admin/admin to edit)
echo.
echo Press any key to stream live container logs (Ctrl+C to detach without stopping containers)...
pause >nul
docker compose logs -f
endlocal
