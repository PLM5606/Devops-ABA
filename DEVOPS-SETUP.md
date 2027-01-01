# SeatSync — DevOps & CI/CD Setup Guide (Windows PowerShell)

SeatSync integrates **6 DevOps & production infrastructure tools** (5 dedicated DevOps tools + Nginx), exceeding the 4-tool assignment requirement with zero manual dashboard or secret setup.

---

## DevOps Tools Integrated

| # | Tool | DevOps Category | Role in SeatSync | Key Files |
|---|---|---|---|---|
| 1 | **Docker & Docker Compose** | Containerization & Orchestration | Multi-stage containerization of `backend` (`node:22-alpine`, non-root) and `frontend` (Vite + Nginx Alpine), orchestrated with an auto-initialized MongoDB 8 single-node replica set (`rs0`) for ACID group-booking transactions. | `backend/Dockerfile`, `frontend/Dockerfile`, `docker-compose.yml`, `docker-compose.atlas.yml` |
| 2 | **GitHub Actions** | CI/CD Pipeline | 4-stage automated pipeline: (1) syntax checks, 10 unit tests & Vite build, (2) Trivy repo/IaC security scan, (3) live Docker Compose boot + E2E smoke test through Nginx + Prometheus/Grafana verification + image scan, (4) automated publishing to GitHub Container Registry (`ghcr.io`). | `.github/workflows/ci-cd.yml` |
| 3 | **Trivy** | DevSecOps Security Scanning | Automated vulnerability, secret, and Dockerfile/IaC misconfiguration scanning in CI/CD and runnable locally via Docker. | `.github/workflows/ci-cd.yml` |
| 4 | **Prometheus** | Metrics & Monitoring | Runs `prom/prometheus:v3.17.0` scraping `GET /metrics` on the backend every 15s (live `available`/`held`/`booked` seat gauges, active Socket.IO WebSockets, HTTP status counters, DB health, RSS memory). | `monitoring/prometheus.yml`, `backend/server.js` |
| 5 | **Grafana** | Observability Dashboards | Runs `grafana/grafana:13.4-slim` with auto-provisioned Prometheus datasource and pre-built **SeatSync — Live Booking & DevOps Telemetry** home dashboard on `http://localhost:3000` (updates every 5 seconds with zero manual setup). | `monitoring/grafana/provisioning/`, `monitoring/grafana/dashboards/seatsync-overview.json` |
| 6 | **Nginx** | Reverse Proxy & WebSocket Gateway | Serves compiled React SPA, proxies `/api/*` and `/health` to Express, and upgrades `/socket.io/*` WebSocket connections for live multi-browser seat sync. | `frontend/nginx.conf` |

---

## Prerequisites (Windows 10 / 11)

1. **Docker Desktop for Windows** (WSL 2 backend enabled) — <https://www.docker.com/products/docker-desktop/>
2. **Git** — <https://git-scm.com/downloads>
3. **Node.js 22.12+ LTS** (optional for Docker run; used for running local `npm test` / `run-smoke.js` in PowerShell) — <https://nodejs.org/>
4. **VS Code** — <https://code.visualstudio.com/>

Verify in PowerShell:

```powershell
docker --version
docker compose version
git --version
node -v
```

Make sure **Docker Desktop is running** before continuing.

---

## Step 1 — Extract and Launch the Full Stack Locally (1 Command)

1. Extract `SeatSync-DevOps-Ready-v2.zip` into a fresh folder, e.g.:
   ```text
   Desktop\SeatSync-DevOps\event-ticket-booking\
   ```
2. Open PowerShell inside `event-ticket-booking` (the folder containing `docker-compose.yml`).
3. Build and start all 6 services (`mongo`, `mongo-seed`, `backend`, `frontend`, `prometheus`, `grafana`):

```powershell
docker compose up -d --build
```

*(Or double-click `START-DEVOPS-WINDOWS.bat`.)*

4. Verify container health:

```powershell
docker compose ps
```

Wait until `seatsync-mongo`, `seatsync-backend`, and `seatsync-frontend` show `healthy` (`seatsync-seed` shows `Exited (0)` once the 2,160 seats are seeded).

### Local Service URLs

| Service | URL | What to Demo |
|---|---|---|
| **SeatSync App (Nginx)** | <http://localhost:8080> | Open in Chrome + Incognito as two users to demo real-time Socket.IO seat holds and bookings through Nginx. |
| **Health Check (via Nginx)** | <http://localhost:8080/health> | `{"status":"ok","database":"connected",...}` |
| **Diagnostics (via Nginx)** | <http://localhost:8080/api/diagnostics> | `3` movies, `3` theatres, `36` screenings, `2160` seats, `"seedComplete":true` |
| **Prometheus Raw Metrics** | <http://localhost:5000/metrics> | Live Prometheus gauges & counters |
| **Prometheus UI** | <http://localhost:9090> | Check **Status -> Target health** (`seatsync-backend` = `UP`) |
| **Grafana Live Dashboard** | <http://localhost:3000> | Opens straight to **SeatSync — Live Booking & DevOps Telemetry** (viewer mode enabled; login `admin` / `admin` to edit). Watch `Seats Held`, `Seats Booked`, and `Active Socket.IO Clients` change live as you book tickets! |

---

## Step 2 — Run Automated Unit & End-to-End Smoke Tests

### 1. Run Backend & DevOps Unit Tests (10 Tests)

```powershell
Set-Location .\backend
npm install
npm test
Set-Location ..
```

Expected output: **10 passed, 0 failed**.

### 2. Run Live End-to-End API Smoke Test Through Nginx

With `docker compose up -d` running:

```powershell
$env:API_URL = "http://localhost:8080/api"
$env:HEALTH_URL = "http://localhost:8080/health"
node .\backend\scripts\run-smoke.js
```

Expected final line: `ALL SMOKE TESTS PASSED.`

### 3. Reset Demo Seats Before Your Viva/Demo

```powershell
docker compose exec backend npm run seed
```

---

## Step 3 — Run Local Trivy Security Scans (No Separate Install Required)

```powershell
# 1. Scan repository for npm vulnerabilities, secrets & Dockerfile/Compose misconfigurations
docker run --rm -v "${PWD}:/project" aquasec/trivy:latest fs --scanners vuln,misconfig,secret --severity HIGH,CRITICAL /project

# 2. Scan built Docker images
docker run --rm -v //var/run/docker.sock:/var/run/docker.sock aquasec/trivy:latest image --severity HIGH,CRITICAL --ignore-unfixed seatsync-backend:local
docker run --rm -v //var/run/docker.sock:/var/run/docker.sock aquasec/trivy:latest image --severity HIGH,CRITICAL --ignore-unfixed seatsync-frontend:local
```

---

## Step 4 — Push to GitHub to Trigger the Automated CI/CD Pipeline

Zero manual GitHub secrets are required—GHCR publishing uses GitHub's built-in `GITHUB_TOKEN`.

From inside `event-ticket-booking` in PowerShell:

```powershell
git init
git branch -M main
git remote add origin https://github.com/PrakhyathMylaar/SeatSync.git
git add .
git commit -m "Add 6-tool DevOps CI/CD stack (Docker, GitHub Actions, Trivy, Prometheus, Grafana, Nginx)"
git push -u origin main
```

*(If your existing repo already has commits on `main`, copy these extracted files into your existing local Git clone, then `git add .`, `git commit`, and `git push`.)*

Then open `https://github.com/PrakhyathMylaar/SeatSync/actions` and verify all 4 stages pass:
1. **1. Lint, Unit Tests & Frontend Build**
2. **2. Security Scan (Trivy Filesystem & IaC)**
3. **3. Docker Build, Live E2E Smoke Test & Image Scan**
4. **4. Publish Docker Images to GHCR**

*(If Stage 4 gets a 403 permission error on GHCR push, open **Repo Settings -> Actions -> General -> Workflow permissions**, select **Read and write permissions**, save, and re-run.)*

---

## Step 5 — Optional: Use MongoDB Atlas Instead of Local Docker MongoDB

```powershell
Copy-Item .env.docker.example .env
notepad .env
# Set MONGO_URI (Atlas URI) and a 64-char JWT_SECRET, save, then run:
docker compose -f docker-compose.atlas.yml up -d --build
```

## Useful Docker Cleanup Commands

```powershell
docker compose logs -f         # Stream live logs
docker compose down            # Stop containers (preserves DB & Grafana data)
docker compose down -v         # Stop containers and wipe all volumes (clean reset)
```
