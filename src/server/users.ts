import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

export type RegisteredUserRecord = {
  id: string;
  name: string;
  email: string;
  phone: string;
  organization: string;
  designation: string;
  role: "admin" | "creator" | "moderator" | "viewer";
  title?: string | undefined;
  timezone?: string | undefined;
  bio?: string | undefined;
  passwordHash: string;
  createdAt: string;
  updatedAt: string;
};

export type SafeUserProfile = Omit<RegisteredUserRecord, "passwordHash">;

const USERS_DB_PATH =
  process.env["USERS_DATABASE_FILE"] || path.join(process.cwd(), "data", "users-db.json");

let memoryUsers: RegisteredUserRecord[] = [];
let usersLoaded = false;

function ensureUsersDir(): void {
  const dir = path.dirname(USERS_DB_PATH);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function loadUsersDb(): void {
  if (usersLoaded) return;
  ensureUsersDir();
  try {
    if (fs.existsSync(USERS_DB_PATH)) {
      const raw = fs.readFileSync(USERS_DB_PATH, "utf-8");
      const parsed = JSON.parse(raw);
      memoryUsers = Array.isArray(parsed) ? (parsed as RegisteredUserRecord[]) : [];
    } else {
      memoryUsers = [];
    }
  } catch {
    memoryUsers = [];
  }
  usersLoaded = true;
}

function saveUsersDb(): void {
  ensureUsersDir();
  const tempPath = `${USERS_DB_PATH}.tmp.${Date.now()}`;
  try {
    fs.writeFileSync(tempPath, JSON.stringify(memoryUsers, null, 2), "utf-8");
    fs.renameSync(tempPath, USERS_DB_PATH);
  } catch (err) {
    console.error("Failed to persist users database:", err);
  }
}

export function toSafeUser(record: RegisteredUserRecord): SafeUserProfile {
  const { passwordHash: _omitted, ...safe } = record;
  return safe;
}

/** Securely hash password with per-user random salt using scrypt */
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${derived}`;
}

/** Constant-time password verification */
export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(":");
  if (parts.length !== 2) return false;
  const salt = parts[0];
  const expectedHex = parts[1];
  if (!salt || !expectedHex) return false;

  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(expectedHex, "hex");
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function findUserByEmail(email: string): RegisteredUserRecord | null {
  loadUsersDb();
  const normalized = email.trim().toLowerCase();
  return memoryUsers.find((u) => u.email.toLowerCase() === normalized) || null;
}

export function findUserById(id: string): RegisteredUserRecord | null {
  loadUsersDb();
  return memoryUsers.find((u) => u.id === id) || null;
}

export function createRegisteredUser(input: {
  name: string;
  email: string;
  phone: string;
  organization: string;
  designation: string;
  password: string;
  role?: "admin" | "creator" | "moderator" | "viewer" | undefined;
}): SafeUserProfile {
  loadUsersDb();
  const normalizedEmail = input.email.trim().toLowerCase();
  if (memoryUsers.some((u) => u.email.toLowerCase() === normalizedEmail)) {
    throw new Error("An account with this email address already exists.");
  }

  const now = new Date().toISOString();
  const record: RegisteredUserRecord = {
    id: `usr-${Date.now()}-${crypto.randomBytes(3).toString("hex")}`,
    name: input.name.trim(),
    email: normalizedEmail,
    phone: input.phone.trim(),
    organization: input.organization.trim(),
    designation: input.designation.trim(),
    title: input.designation.trim(),
    role: input.role ?? "creator",
    passwordHash: hashPassword(input.password),
    createdAt: now,
    updatedAt: now,
  };

  memoryUsers.unshift(record);
  saveUsersDb();
  return toSafeUser(record);
}

export function updateRegisteredUser(
  id: string,
  updates: {
    name?: string | undefined;
    phone?: string | undefined;
    organization?: string | undefined;
    designation?: string | undefined;
    title?: string | undefined;
    timezone?: string | undefined;
    bio?: string | undefined;
  },
): SafeUserProfile | null {
  loadUsersDb();
  const idx = memoryUsers.findIndex((u) => u.id === id);
  if (idx === -1) return null;
  const existing = memoryUsers[idx];
  if (!existing) return null;

  const updated: RegisteredUserRecord = {
    ...existing,
    ...(updates.name !== undefined ? { name: updates.name.trim() } : {}),
    ...(updates.phone !== undefined ? { phone: updates.phone.trim() } : {}),
    ...(updates.organization !== undefined ? { organization: updates.organization.trim() } : {}),
    ...(updates.designation !== undefined
      ? { designation: updates.designation.trim(), title: updates.designation.trim() }
      : {}),
    ...(updates.title !== undefined ? { title: updates.title.trim() } : {}),
    ...(updates.timezone !== undefined ? { timezone: updates.timezone.trim() } : {}),
    ...(updates.bio !== undefined ? { bio: updates.bio.trim() } : {}),
    updatedAt: new Date().toISOString(),
  };

  memoryUsers[idx] = updated;
  saveUsersDb();
  return toSafeUser(updated);
}
