import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import type { EnterpriseRole, UserCategory } from "./types";

export type RegisteredUserRecord = {
  id: string;
  name: string;
  email: string;
  phone: string;
  organization: string;
  organizationId?: string | undefined;
  designation: string;
  role: EnterpriseRole;
  userCategory: UserCategory;
  accountStatus: "active" | "suspended";
  invitedBy?: string | undefined;
  title?: string | undefined;
  timezone?: string | undefined;
  bio?: string | undefined;
  passwordHash: string;
  createdAt: string;
  updatedAt: string;
};

export type SafeUserProfile = Omit<RegisteredUserRecord, "passwordHash">;

function getUsersDbPath(): string {
  return process.env["USERS_DATABASE_FILE"] || path.join(process.cwd(), "data", "users-db.json");
}

let memoryUsers: RegisteredUserRecord[] = [];
let usersLoaded = false;
let loadedPath: string | null = null;

function ensureUsersDir(): void {
  const dir = path.dirname(getUsersDbPath());
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function normalizeUserRecord(raw: Partial<RegisteredUserRecord>): RegisteredUserRecord {
  const role: EnterpriseRole = raw.role || "creator";
  const inferredCategory: UserCategory =
    raw.userCategory ||
    (role === "super_admin"
      ? "super_admin"
      : raw.organizationId || role === "org_admin"
        ? "organization"
        : "direct_user");

  return {
    id: raw.id || `usr-${Date.now()}`,
    name: raw.name || "User",
    email: (raw.email || "").toLowerCase(),
    phone: raw.phone || "",
    organization: raw.organization || "Personal Workspace",
    ...(raw.organizationId ? { organizationId: raw.organizationId } : {}),
    designation: raw.designation || raw.title || "Member",
    role,
    userCategory: inferredCategory,
    accountStatus: raw.accountStatus || "active",
    ...(raw.invitedBy ? { invitedBy: raw.invitedBy } : {}),
    title: raw.title || raw.designation || "Member",
    ...(raw.timezone ? { timezone: raw.timezone } : {}),
    ...(raw.bio ? { bio: raw.bio } : {}),
    passwordHash: raw.passwordHash || "",
    createdAt: raw.createdAt || new Date().toISOString(),
    updatedAt: raw.updatedAt || new Date().toISOString(),
  };
}

function loadUsersDb(): void {
  const dbPath = getUsersDbPath();
  if (usersLoaded && loadedPath === dbPath) return;
  ensureUsersDir();
  try {
    if (fs.existsSync(dbPath)) {
      const raw = fs.readFileSync(dbPath, "utf-8");
      const parsed = JSON.parse(raw);
      memoryUsers = Array.isArray(parsed)
        ? (parsed as Partial<RegisteredUserRecord>[]).map(normalizeUserRecord)
        : [];
    } else {
      memoryUsers = [];
    }
  } catch {
    memoryUsers = [];
  }
  usersLoaded = true;
  loadedPath = dbPath;
}

function saveUsersDb(): void {
  ensureUsersDir();
  const dbPath = getUsersDbPath();
  const tempPath = `${dbPath}.tmp.${Date.now()}`;
  try {
    fs.writeFileSync(tempPath, JSON.stringify(memoryUsers, null, 2), "utf-8");
    fs.renameSync(tempPath, dbPath);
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

export function listRegisteredUsers(filters?: {
  organizationId?: string | undefined;
  userCategory?: UserCategory | undefined;
}): SafeUserProfile[] {
  loadUsersDb();
  let rows = [...memoryUsers];
  if (filters?.organizationId) {
    rows = rows.filter((u) => u.organizationId === filters.organizationId);
  }
  if (filters?.userCategory) {
    rows = rows.filter((u) => u.userCategory === filters.userCategory);
  }
  return rows.map(toSafeUser);
}

export function createRegisteredUser(input: {
  name: string;
  email: string;
  phone: string;
  organization: string;
  organizationId?: string | undefined;
  designation: string;
  password: string;
  role?: EnterpriseRole | undefined;
  userCategory?: UserCategory | undefined;
  invitedBy?: string | undefined;
}): SafeUserProfile {
  loadUsersDb();
  const normalizedEmail = input.email.trim().toLowerCase();
  if (memoryUsers.some((u) => u.email.toLowerCase() === normalizedEmail)) {
    throw new Error("An account with this email address already exists.");
  }

  const now = new Date().toISOString();
  const role: EnterpriseRole = input.role ?? "creator";
  const userCategory: UserCategory =
    input.userCategory ??
    (input.organizationId || role === "org_admin" ? "organization" : "direct_user");

  const record: RegisteredUserRecord = {
    id: `usr-${Date.now()}-${crypto.randomBytes(3).toString("hex")}`,
    name: input.name.trim(),
    email: normalizedEmail,
    phone: input.phone.trim(),
    organization: input.organization.trim(),
    ...(input.organizationId ? { organizationId: input.organizationId } : {}),
    designation: input.designation.trim(),
    title: input.designation.trim(),
    role,
    userCategory,
    accountStatus: "active",
    ...(input.invitedBy ? { invitedBy: input.invitedBy } : {}),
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
    organizationId?: string | undefined;
    designation?: string | undefined;
    title?: string | undefined;
    timezone?: string | undefined;
    bio?: string | undefined;
    role?: EnterpriseRole | undefined;
    accountStatus?: "active" | "suspended" | undefined;
    userCategory?: UserCategory | undefined;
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
    ...(updates.organizationId !== undefined ? { organizationId: updates.organizationId } : {}),
    ...(updates.designation !== undefined
      ? { designation: updates.designation.trim(), title: updates.designation.trim() }
      : {}),
    ...(updates.title !== undefined ? { title: updates.title.trim() } : {}),
    ...(updates.timezone !== undefined ? { timezone: updates.timezone.trim() } : {}),
    ...(updates.bio !== undefined ? { bio: updates.bio.trim() } : {}),
    ...(updates.role !== undefined ? { role: updates.role } : {}),
    ...(updates.accountStatus !== undefined ? { accountStatus: updates.accountStatus } : {}),
    ...(updates.userCategory !== undefined ? { userCategory: updates.userCategory } : {}),
    updatedAt: new Date().toISOString(),
  };

  memoryUsers[idx] = updated;
  saveUsersDb();
  return toSafeUser(updated);
}
