import { randomBytes } from "crypto";

export function id(prefix = ""): string {
  const raw = randomBytes(9).toString("hex");
  return prefix ? `${prefix}_${raw}` : raw;
}

export function nowIso(): string {
  return new Date().toISOString();
}
