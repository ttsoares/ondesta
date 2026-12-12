// Backup after every publish (replaces the old cron job): scripts/mongo-backup.sh dumps the DB and photos into
// ~/OndEsta-backup/<date>/ and, with BACKUP_OFFSITE set in .env.local, copies that folder to another machine.
import { execFile } from "node:child_process";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { DB_NAME } from "./mongodb.ts";
import { PHOTOS_DIR } from "./photos.ts";
import { REAL_DB } from "./publishTarget.ts";

const run = promisify(execFile);
const BACKUP_DIR = path.join(os.homedir(), "OndEsta-backup") + "/";

// Returns a sentence for the publish result line; never throws, since the publish itself already succeeded
export async function backup(): Promise<string> {
  if (DB_NAME !== REAL_DB) return ""; // sample data stays out of the real backups
  // cwd is notebook/ for both `npm run publish` and `next start`
  const script = path.join(process.cwd(), "scripts", "mongo-backup.sh");
  try {
    const { stdout } = await run("bash", [script, DB_NAME, BACKUP_DIR, PHOTOS_DIR], { timeout: 10 * 60_000 });
    return ` Backup: ${lines(stdout)}.`;
  } catch (e) {
    const err = e as { stdout?: string; stderr?: string; message?: string };
    return ` Backup FALHOU: ${lines(`${err.stdout ?? ""}\n${err.stderr || err.message || e}`)}.`;
  }
}

// the script's log lines without their "YYYY-MM-DD HH:MM:SS ondesta: " prefix
const lines = (s: string) =>
  s.split("\n").map((l) => l.replace(/^\S+ \S+ \S+: /, "").trim()).filter(Boolean).join("; ");
