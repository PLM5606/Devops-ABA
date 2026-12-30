import { execFileSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";
import { loadEnvironment, validateEnvironment, getMongoHost } from "../config/environment.js";
import Event from "../models/Event.js";
import Seat from "../models/Seat.js";

loadEnvironment();

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const seedScriptPath = path.join(__dirname, "seed.js");

async function main() {
  const problems = validateEnvironment();
  if (problems.length) {
    throw new Error(problems.join(" "));
  }

  console.log(`[SeatSync Auto-Seed] Checking MongoDB host: ${getMongoHost()}`);
  await mongoose.connect(process.env.MONGO_URI.trim(), { serverSelectionTimeoutMS: 12000 });

  const [eventCount, seatCount] = await Promise.all([
    Event.countDocuments(),
    Seat.countDocuments()
  ]);

  await mongoose.disconnect();

  if (eventCount === 36 && seatCount === 2160) {
    console.log("[SeatSync Auto-Seed] Demo data already present (36 shows, 2160 seats). Preserving existing bookings.");
    return;
  }

  console.log(`[SeatSync Auto-Seed] Found ${eventCount} shows and ${seatCount} seats. Running full seed...`);
  execFileSync(process.execPath, [seedScriptPath], { stdio: "inherit", env: process.env });
}

main().catch(async (error) => {
  console.error("[SeatSync Auto-Seed] Failed:", error.message);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
