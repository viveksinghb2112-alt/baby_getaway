import fs from "fs";
import path from "path";
import Database from "better-sqlite3";
import { SCHEMA } from "@/lib/schema";

const DATA_DIR = path.join(process.cwd(), "data");
const DB_PATH = process.env.ECOSYSTEM_DB_PATH || path.join(process.cwd(), "data", "ecosystem.db");

let instance: Database.Database | null = null;

export function getDb(): Database.Database {
  if (instance) return instance;
  fs.mkdirSync(/* turbopackIgnore: true */ DATA_DIR, { recursive: true });
  fs.mkdirSync(/* turbopackIgnore: true */ path.join(DATA_DIR, "uploads"), { recursive: true });
  const db = new Database(DB_PATH);
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.exec(SCHEMA);
  instance = db;
  return db;
}
