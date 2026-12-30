import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const backendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (file) => readFile(path.join(backendDir, file), "utf8");

test("seed configuration defines the required 3 movies, 3 theatres and 4 showtimes", async () => {
  const seed = await read("seed/seed.js");
  assert.equal((seed.match(/title: "(?:Project Orion|Echoes of Tomorrow|Chase Protocol)"/g) || []).length, 3);
  assert.equal((seed.match(/key: "(?:drc|inox|pvr)"/g) || []).length, 3);
  assert.match(seed, /\["09:15", "12:45", "16:30", "20:15"\]/);
  assert.match(seed, /const rows = \["A", "B", "C", "D", "E", "F"\]/);
  assert.match(seed, /const seatsPerRow = 10/);
});

test("event route registers Movie and Theatre before populate", async () => {
  const route = await read("routes/eventRoutes.js");
  assert.match(route, /import "\.\.\/models\/Movie\.js"/);
  assert.match(route, /import "\.\.\/models\/Theatre\.js"/);
  assert.match(route, /populate\("movieId"/);
  assert.match(route, /populate\("theatreId"/);
});

test("authentication hashes passwords and returns a JWT", async () => {
  const route = await read("routes/authRoutes.js");
  assert.match(route, /bcrypt\.hash\(password/);
  assert.match(route, /bcrypt\.compare\(password/);
  assert.match(route, /jwt\.sign\(/);
});

test("payment validates held seats and does not persist dummy password", async () => {
  const route = await read("routes/paymentRoutes.js");
  assert.match(route, /heldByUser: req\.user\.id/);
  assert.match(route, /holdExpiresAt: \{ \$gt: now \}/);
  assert.match(route, /withTransaction/);
  assert.match(route, /maskedAccountNumber/);
  assert.doesNotMatch(route, /accountPassword\s*:/);
});

test("seat holds use a conditional atomic update and Socket.IO events", async () => {
  const route = await read("routes/seatRoutes.js");
  assert.match(route, /findOneAndUpdate\(/);
  assert.match(route, /status: "available"/);
  assert.match(route, /seat:updated/);
});

const repoRoot = path.resolve(backendDir, "..");
const readRoot = (file) => readFile(path.join(repoRoot, file), "utf8");

test("server exposes Prometheus /metrics endpoint and graceful shutdown hooks", async () => {
  const server = await read("server.js");
  assert.match(server, /app\.get\("\/metrics"/);
  assert.match(server, /seatsync_seats_total/);
  assert.match(server, /seatsync_active_websocket_connections/);
  assert.match(server, /process\.on\("SIGTERM"/);
});

test("Dockerfiles use Node 22 Alpine, non-root or Nginx multi-stage, and HEALTHCHECK", async () => {
  const backendDocker = await read("Dockerfile");
  const frontendDocker = await readRoot("frontend/Dockerfile");
  assert.match(backendDocker, /FROM node:22-alpine/);
  assert.match(backendDocker, /USER node/);
  assert.match(backendDocker, /HEALTHCHECK/);
  assert.match(frontendDocker, /FROM node:22-alpine AS builder/);
  assert.match(frontendDocker, /FROM nginx:1\.27-alpine/);
  assert.match(frontendDocker, /HEALTHCHECK/);
});

test("Nginx configuration proxies API, health, and Socket.IO WebSockets", async () => {
  const nginx = await readRoot("frontend/nginx.conf");
  assert.match(nginx, /location \/api\//);
  assert.match(nginx, /location \/socket\.io\//);
  assert.match(nginx, /proxy_set_header Upgrade \$http_upgrade;/);
  assert.match(nginx, /try_files \$uri \$uri\/ \/index\.html;/);
});

test("Grafana auto-provisioning wires Prometheus datasource and SeatSync live dashboard", async () => {
  const ds = await readRoot("monitoring/grafana/provisioning/datasources/prometheus.yml");
  const dashCfg = await readRoot("monitoring/grafana/provisioning/dashboards/dashboards.yml");
  const dashboard = JSON.parse(await readRoot("monitoring/grafana/dashboards/seatsync-overview.json"));
  assert.match(ds, /http:\/\/prometheus:9090/);
  assert.match(dashCfg, /\/etc\/grafana\/dashboards/);
  assert.equal(dashboard.uid, "seatsync-live");
  assert.ok(Array.isArray(dashboard.panels) && dashboard.panels.length >= 8);
});

test("docker-compose and GitHub Actions CI/CD wire replica set, smoke tests, Trivy, Prometheus, and Grafana", async () => {
  const compose = await readRoot("docker-compose.yml");
  const workflow = await readRoot(".github/workflows/ci-cd.yml");
  assert.match(compose, /--replSet/);
  assert.match(compose, /rs0/);
  assert.match(compose, /prom\/prometheus:v3\.17\.0/);
  assert.match(compose, /grafana\/grafana:13\.4-slim/);
  assert.match(workflow, /actions\/checkout@v7/);
  assert.match(workflow, /actions\/setup-node@v7/);
  assert.match(workflow, /aquasecurity\/trivy-action@v0\.36\.0/);
  assert.match(workflow, /run-smoke\.js/);
});
