import crypto from "node:crypto";

export const SHEET_SCHEMA = {
  Users: [
    "user_id",
    "full_name",
    "email",
    "phone",
    "organization",
    "designation",
    "password_hash",
    "role",
    "created_at",
  ],
  Videos: [
    "video_id",
    "title",
    "description",
    "owner_id",
    "original_filename",
    "storage_key",
    "file_size",
    "mime_type",
    "duration",
    "category_id",
    "visibility",
    "status",
    "created_at",
  ],
  Categories: ["category_id", "category_name", "description", "created_at"],
  Tags: ["tag_id", "tag_name", "created_at"],
  VideoTags: ["video_id", "tag_id"],
  Channels: ["channel_id", "channel_name", "description", "owner_id", "visibility", "created_at"],
  Groups: ["group_id", "group_name", "description", "owner_id", "created_at"],
  Folders: ["folder_id", "folder_name", "parent_folder_id", "owner_id", "created_at"],
  VideoTranscripts: [
    "transcript_id",
    "video_id",
    "transcript_text",
    "language",
    "transcription_status",
    "created_at",
  ],
  ActivityLogs: ["log_id", "user_id", "action", "entity_type", "entity_id", "timestamp"],
} as const;

export type SheetTabName = keyof typeof SHEET_SCHEMA;

export type SheetUserPayload = {
  id: string;
  name: string;
  email: string;
  phone?: string | undefined;
  organization?: string | undefined;
  designation?: string | undefined;
  passwordHash?: string | undefined;
  role: string;
  createdAt?: string | undefined;
  updatedAt?: string | undefined;
};

export type SheetVideoPayload = {
  id: string;
  title: string;
  description?: string | undefined;
  ownerId: string;
  originalFilename?: string | undefined;
  authorName: string;
  authorEmail: string;
  storageKey: string;
  mimeType: string;
  fileSize: number;
  durationSec: number;
  status: string;
  visibility: string;
  category: string;
  tags: string[];
  createdAt: string;
  updatedAt: string;
};

export type SheetSyncResult = {
  synced: boolean;
  provider?: "webhook" | "sheets-api" | undefined;
  reason?: string | undefined;
};

export type SheetsConnectionStatus = {
  configured: boolean;
  connected: boolean;
  spreadsheetIdMasked: string | null;
  missingTabs: SheetTabName[];
  existingTabs: string[];
  error?: string | undefined;
};

// In-memory OAuth token cache & per-tab concurrency mutexes
let cachedToken: { token: string; expiresAtMs: number } | null = null;
let schemaVerifiedForId: string | null = null;
const tabLocks = new Map<string, Promise<unknown>>();

export function generateUniqueId(prefix: string): string {
  return `${prefix}-${Date.now()}-${crypto.randomBytes(4).toString("hex")}`;
}

async function withTabLock<T>(tab: string, task: () => Promise<T>): Promise<T> {
  const previous = tabLocks.get(tab) ?? Promise.resolve();
  let release!: () => void;
  const current = new Promise<void>((resolve) => {
    release = resolve;
  });
  tabLocks.set(
    tab,
    previous.then(() => current),
  );
  await previous;
  try {
    return await task();
  } finally {
    release();
  }
}

function getSheetsConfig(): {
  spreadsheetId: string;
  clientEmail: string;
  privateKey: string;
} | null {
  const spreadsheetId = process.env["GOOGLE_SHEETS_SPREADSHEET_ID"]?.trim();
  const clientEmail = process.env["GOOGLE_SERVICE_ACCOUNT_EMAIL"]?.trim();
  const privateKey = process.env["GOOGLE_PRIVATE_KEY"]?.trim();
  if (!spreadsheetId || !clientEmail || !privateKey) return null;
  return { spreadsheetId, clientEmail, privateKey };
}

export function isSheetsConfigured(): boolean {
  return getSheetsConfig() !== null;
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

async function getGoogleAccessToken(clientEmail: string, privateKeyRaw: string): Promise<string> {
  if (cachedToken && Date.now() < cachedToken.expiresAtMs - 60_000) {
    return cachedToken.token;
  }

  const privateKey = privateKeyRaw.replace(/\\n/g, "\n");
  const now = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: "RS256", typ: "JWT" }));
  const claim = base64UrlEncode(
    JSON.stringify({
      iss: clientEmail,
      scope: "https://www.googleapis.com/auth/spreadsheets",
      aud: "https://oauth2.googleapis.com/token",
      exp: now + 3600,
      iat: now,
    }),
  );

  const signInput = `${header}.${claim}`;
  const signer = crypto.createSign("RSA-SHA256");
  signer.update(signInput);
  const signature = base64UrlEncode(signer.sign(privateKey));
  const assertion = `${signInput}.${signature}`;

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion,
    }),
  });

  if (!tokenRes.ok) {
    throw new Error(`Google OAuth token exchange failed: HTTP ${tokenRes.status}`);
  }
  const tokenJson = (await tokenRes.json()) as { access_token?: string; expires_in?: number };
  if (!tokenJson.access_token) {
    throw new Error("Google OAuth response did not include access_token");
  }

  cachedToken = {
    token: tokenJson.access_token,
    expiresAtMs: Date.now() + (tokenJson.expires_in ?? 3600) * 1000,
  };
  return cachedToken.token;
}

/**
 * Executes Google Sheets API calls with exponential backoff on 429 quota limits and 5xx errors.
 */
async function sheetsFetch(url: string, init: RequestInit = {}): Promise<Response> {
  const cfg = getSheetsConfig();
  if (!cfg) {
    throw new Error("Google Sheets credentials are not configured in environment variables.");
  }

  const maxRetries = 3;
  let lastError: unknown;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const accessToken = await getGoogleAccessToken(cfg.clientEmail, cfg.privateKey);
    const res = await fetch(url, {
      ...init,
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
        ...init.headers,
      },
    });

    if (res.ok) return res;

    if (res.status === 401) {
      cachedToken = null; // Force token refresh
    }

    if ((res.status === 429 || res.status >= 500) && attempt < maxRetries) {
      const delayMs = Math.min(8000, 400 * Math.pow(2, attempt) + Math.random() * 250);
      await new Promise((r) => setTimeout(r, delayMs));
      continue;
    }

    const bodyText = await res.text().catch(() => "");
    lastError = new Error(
      `Google Sheets API error (HTTP ${res.status}): ${bodyText.slice(0, 300)}`,
    );
    break;
  }

  throw lastError instanceof Error ? lastError : new Error("Google Sheets API request failed");
}

type SpreadsheetMetadata = {
  sheets?: { properties?: { sheetId?: number; title?: string } }[];
};

async function getSpreadsheetMetadata(spreadsheetId: string): Promise<Map<string, number>> {
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId,
  )}?fields=sheets.properties(sheetId,title)`;
  const res = await sheetsFetch(url, { method: "GET" });
  const meta = (await res.json()) as SpreadsheetMetadata;
  const map = new Map<string, number>();
  for (const s of meta.sheets ?? []) {
    if (s.properties?.title && typeof s.properties.sheetId === "number") {
      map.set(s.properties.title, s.properties.sheetId);
    }
  }
  return map;
}

/**
 * Safely creates any missing tabs from SHEET_SCHEMA and writes missing column headers.
 */
export async function ensureSpreadsheetSchema(force: boolean = false): Promise<{
  createdTabs: SheetTabName[];
  existingTabs: string[];
}> {
  const cfg = getSheetsConfig();
  if (!cfg) {
    throw new Error("Google Sheets credentials are not configured.");
  }

  if (!force && schemaVerifiedForId === cfg.spreadsheetId) {
    return { createdTabs: [], existingTabs: Object.keys(SHEET_SCHEMA) };
  }

  return withTabLock("__schema__", async () => {
    const existing = await getSpreadsheetMetadata(cfg.spreadsheetId);
    const missingTabs = (Object.keys(SHEET_SCHEMA) as SheetTabName[]).filter(
      (tab) => !existing.has(tab),
    );

    if (missingTabs.length > 0) {
      const batchUrl = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
        cfg.spreadsheetId,
      )}:batchUpdate`;
      await sheetsFetch(batchUrl, {
        method: "POST",
        body: JSON.stringify({
          requests: missingTabs.map((title) => ({
            addSheet: { properties: { title } },
          })),
        }),
      });
    }

    // Ensure row 1 headers exist on each tab
    for (const tab of Object.keys(SHEET_SCHEMA) as SheetTabName[]) {
      const headers = SHEET_SCHEMA[tab];
      const headerRange = `${tab}!A1:${String.fromCharCode(64 + headers.length)}1`;
      const checkRes = await sheetsFetch(
        `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
          cfg.spreadsheetId,
        )}/values/${encodeURIComponent(headerRange)}`,
        { method: "GET" },
      );
      const checkJson = (await checkRes.json()) as { values?: string[][] };
      const firstRow = checkJson.values?.[0] ?? [];
      if (firstRow.length === 0) {
        await sheetsFetch(
          `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
            cfg.spreadsheetId,
          )}/values/${encodeURIComponent(headerRange)}?valueInputOption=RAW`,
          {
            method: "PUT",
            body: JSON.stringify({ values: [[...headers]] }),
          },
        );
      }
    }

    schemaVerifiedForId = cfg.spreadsheetId;
    return {
      createdTabs: missingTabs,
      existingTabs: Array.from(existing.keys()),
    };
  });
}

function rowToRecord<T extends Record<string, string>>(
  headers: readonly string[],
  row: string[],
): T {
  const obj: Record<string, string> = {};
  headers.forEach((col, i) => {
    obj[col] = row[i] ?? "";
  });
  return obj as T;
}

function recordToRow(headers: readonly string[], record: Record<string, unknown>): string[] {
  return headers.map((col) => {
    const val = record[col];
    return val === undefined || val === null ? "" : String(val);
  });
}

/** Read all records from a spreadsheet tab */
export async function readRecords<T extends Record<string, string>>(
  tab: SheetTabName,
): Promise<T[]> {
  const cfg = getSheetsConfig();
  if (!cfg) return [];
  await ensureSpreadsheetSchema();

  const headers = SHEET_SCHEMA[tab];
  const range = `${tab}!A2:${String.fromCharCode(64 + headers.length)}`;
  const res = await sheetsFetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      cfg.spreadsheetId,
    )}/values/${encodeURIComponent(range)}`,
    { method: "GET" },
  );
  const data = (await res.json()) as { values?: string[][] };
  return (data.values ?? []).map((row) => rowToRecord<T>(headers, row));
}

/** Search records in a spreadsheet tab across all or specified columns */
export async function searchRecords<T extends Record<string, string>>(
  tab: SheetTabName,
  query: string,
  fields?: (keyof T)[],
): Promise<T[]> {
  const rows = await readRecords<T>(tab);
  const q = query.trim().toLowerCase();
  if (!q) return rows;

  return rows.filter((row) => {
    const keys = fields ?? (Object.keys(row) as (keyof T)[]);
    return keys.some((k) =>
      String(row[k] ?? "")
        .toLowerCase()
        .includes(q),
    );
  });
}

/**
 * Insert a record into a spreadsheet tab with duplicate prevention and tab locking.
 */
export async function insertRecord<T extends Record<string, unknown>>(
  tab: SheetTabName,
  record: T,
  uniqueKeys?: (keyof T)[],
): Promise<{ inserted: boolean; record: Record<string, string> }> {
  const cfg = getSheetsConfig();
  if (!cfg) {
    throw new Error("Google Sheets credentials are not configured.");
  }
  await ensureSpreadsheetSchema();

  return withTabLock(tab, async () => {
    const headers = SHEET_SCHEMA[tab];
    const existing = await readRecords<Record<string, string>>(tab);

    if (uniqueKeys && uniqueKeys.length > 0) {
      const duplicate = existing.find((row) =>
        uniqueKeys.every(
          (k) =>
            String(row[String(k)] ?? "")
              .trim()
              .toLowerCase() ===
            String(record[k] ?? "")
              .trim()
              .toLowerCase(),
        ),
      );
      if (duplicate) {
        return { inserted: false, record: duplicate };
      }
    }

    const rowValues = recordToRow(headers, record);
    const range = `${tab}!A:${String.fromCharCode(64 + headers.length)}`;
    await sheetsFetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
        cfg.spreadsheetId,
      )}/values/${encodeURIComponent(range)}:append?valueInputOption=USER_ENTERED`,
      {
        method: "POST",
        body: JSON.stringify({ values: [rowValues] }),
      },
    );

    return { inserted: true, record: rowToRecord(headers, rowValues) };
  });
}

/** Update a record in place matching idColumn === idValue */
export async function updateRecord(
  tab: SheetTabName,
  idColumn: string,
  idValue: string,
  updates: Record<string, unknown>,
): Promise<Record<string, string> | null> {
  const cfg = getSheetsConfig();
  if (!cfg) return null;
  await ensureSpreadsheetSchema();

  return withTabLock(tab, async () => {
    const headers = SHEET_SCHEMA[tab];
    const rows = await readRecords<Record<string, string>>(tab);
    const idx = rows.findIndex((r) => r[idColumn] === idValue);
    if (idx === -1) return null;

    const current = rows[idx];
    if (!current) return null;

    const merged: Record<string, unknown> = { ...current, ...updates };
    const rowValues = recordToRow(headers, merged);
    const sheetRowNum = idx + 2; // 1-indexed, skipping header row 1
    const range = `${tab}!A${sheetRowNum}:${String.fromCharCode(64 + headers.length)}${sheetRowNum}`;

    await sheetsFetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
        cfg.spreadsheetId,
      )}/values/${encodeURIComponent(range)}?valueInputOption=USER_ENTERED`,
      {
        method: "PUT",
        body: JSON.stringify({ values: [rowValues] }),
      },
    );

    return rowToRecord(headers, rowValues);
  });
}

/** Delete a record row cleanly via batchUpdate deleteDimension */
export async function deleteRecord(
  tab: SheetTabName,
  idColumn: string,
  idValue: string,
): Promise<boolean> {
  const cfg = getSheetsConfig();
  if (!cfg) return false;
  await ensureSpreadsheetSchema();

  return withTabLock(tab, async () => {
    const rows = await readRecords<Record<string, string>>(tab);
    const idx = rows.findIndex((r) => r[idColumn] === idValue);
    if (idx === -1) return false;

    const sheetMap = await getSpreadsheetMetadata(cfg.spreadsheetId);
    const sheetId = sheetMap.get(tab);
    if (sheetId === undefined) return false;

    const startIndex = idx + 1; // 0-based index (row 1 is header = 0)
    const batchUrl = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
      cfg.spreadsheetId,
    )}:batchUpdate`;

    await sheetsFetch(batchUrl, {
      method: "POST",
      body: JSON.stringify({
        requests: [
          {
            deleteDimension: {
              range: {
                sheetId,
                dimension: "ROWS",
                startIndex,
                endIndex: startIndex + 1,
              },
            },
          },
        ],
      }),
    });

    return true;
  });
}

/** Performs a real read check against the configured Google Sheet (never fakes success) */
export async function testSheetsConnection(): Promise<SheetsConnectionStatus> {
  const cfg = getSheetsConfig();
  if (!cfg) {
    return {
      configured: false,
      connected: false,
      spreadsheetIdMasked: null,
      missingTabs: Object.keys(SHEET_SCHEMA) as SheetTabName[],
      existingTabs: [],
      error:
        "Missing GOOGLE_SHEETS_SPREADSHEET_ID, GOOGLE_SERVICE_ACCOUNT_EMAIL, or GOOGLE_PRIVATE_KEY.",
    };
  }

  const masked =
    cfg.spreadsheetId.length > 10
      ? `${cfg.spreadsheetId.slice(0, 6)}…${cfg.spreadsheetId.slice(-4)}`
      : "***";

  try {
    const existing = await getSpreadsheetMetadata(cfg.spreadsheetId);
    const existingTabs = Array.from(existing.keys());
    const missingTabs = (Object.keys(SHEET_SCHEMA) as SheetTabName[]).filter(
      (t) => !existing.has(t),
    );
    return {
      configured: true,
      connected: true,
      spreadsheetIdMasked: masked,
      missingTabs,
      existingTabs,
    };
  } catch (err) {
    return {
      configured: true,
      connected: false,
      spreadsheetIdMasked: masked,
      missingTabs: Object.keys(SHEET_SCHEMA) as SheetTabName[],
      existingTabs: [],
      error: err instanceof Error ? err.message : "Failed to connect to Google Sheets API.",
    };
  }
}

/** Syncs user registration/profile updates to Google Sheets (Users + ActivityLogs tabs) */
export async function syncUserToGoogleSheets(
  action: "register" | "update_profile",
  user: SheetUserPayload,
): Promise<SheetSyncResult> {
  const webhookUrl = process.env["GOOGLE_SHEETS_WEBHOOK_URL"];
  if (webhookUrl) {
    try {
      const secret = process.env["GOOGLE_SHEETS_WEBHOOK_SECRET"];
      const res = await fetch(webhookUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(secret ? { "x-webhook-secret": secret } : {}),
        },
        body: JSON.stringify({ entity: "user", action, user }),
      });
      return { synced: res.ok, provider: "webhook" };
    } catch (err) {
      return {
        synced: false,
        provider: "webhook",
        reason: err instanceof Error ? err.message : "Webhook failed",
      };
    }
  }

  if (!isSheetsConfigured()) {
    return { synced: false, reason: "Google Sheets environment variables not configured" };
  }

  try {
    if (action === "register") {
      await insertRecord(
        "Users",
        {
          user_id: user.id,
          full_name: user.name,
          email: user.email,
          phone: user.phone || "",
          organization: user.organization || "",
          designation: user.designation || "",
          password_hash: user.passwordHash || "[redacted]",
          role: user.role,
          created_at: user.createdAt || new Date().toISOString(),
        },
        ["email"],
      );
    } else {
      await updateRecord("Users", "user_id", user.id, {
        full_name: user.name,
        phone: user.phone || "",
        organization: user.organization || "",
        designation: user.designation || "",
        role: user.role,
      });
    }

    await insertRecord("ActivityLogs", {
      log_id: generateUniqueId("log"),
      user_id: user.id,
      action: `user.${action}`,
      entity_type: "Users",
      entity_id: user.id,
      timestamp: new Date().toISOString(),
    });

    return { synced: true, provider: "sheets-api" };
  } catch (err) {
    return {
      synced: false,
      provider: "sheets-api",
      reason: err instanceof Error ? err.message : "Google Sheets API sync failed",
    };
  }
}

/** Syncs ONLY video metadata & storage_key reference to Google Sheets (never video binaries) */
export async function syncVideoToGoogleSheets(
  action: "create" | "upload" | "update" | "delete",
  video: SheetVideoPayload,
): Promise<SheetSyncResult> {
  const webhookUrl = process.env["GOOGLE_SHEETS_WEBHOOK_URL"];
  if (webhookUrl) {
    try {
      const secret = process.env["GOOGLE_SHEETS_WEBHOOK_SECRET"];
      const res = await fetch(webhookUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(secret ? { "x-webhook-secret": secret } : {}),
        },
        body: JSON.stringify({ entity: "video", action, video }),
      });
      return { synced: res.ok, provider: "webhook" };
    } catch (err) {
      return {
        synced: false,
        provider: "webhook",
        reason: err instanceof Error ? err.message : "Webhook failed",
      };
    }
  }

  if (!isSheetsConfigured()) {
    return { synced: false, reason: "Google Sheets environment variables not configured" };
  }

  try {
    if (action === "create" || action === "upload") {
      await insertRecord(
        "Videos",
        {
          video_id: video.id,
          title: video.title,
          description: video.description || "",
          owner_id: video.ownerId,
          original_filename: video.originalFilename || `${video.id}.webm`,
          storage_key: video.storageKey,
          file_size: video.fileSize,
          mime_type: video.mimeType,
          duration: video.durationSec,
          category_id: video.category,
          visibility: video.visibility,
          status: video.status,
          created_at: video.createdAt,
        },
        ["video_id"],
      );
    } else if (action === "update") {
      await updateRecord("Videos", "video_id", video.id, {
        title: video.title,
        description: video.description || "",
        category_id: video.category,
        visibility: video.visibility,
        status: video.status,
        duration: video.durationSec,
      });
    } else if (action === "delete") {
      await deleteRecord("Videos", "video_id", video.id);
    }

    await insertRecord("ActivityLogs", {
      log_id: generateUniqueId("log"),
      user_id: video.ownerId,
      action: `video.${action}`,
      entity_type: "Videos",
      entity_id: video.id,
      timestamp: new Date().toISOString(),
    });

    return { synced: true, provider: "sheets-api" };
  } catch (err) {
    return {
      synced: false,
      provider: "sheets-api",
      reason: err instanceof Error ? err.message : "Google Sheets API sync failed",
    };
  }
}

/** Syncs generic CMS entity (Categories, Tags, Channels, Groups, Folders, etc.) to Webhook when configured */
export async function syncEntityToWebhook(
  tab: SheetTabName,
  action: "insert" | "update" | "delete",
  record: Record<string, unknown>,
): Promise<SheetSyncResult> {
  const webhookUrl = process.env["GOOGLE_SHEETS_WEBHOOK_URL"];
  if (!webhookUrl) {
    return { synced: false, reason: "Webhook not configured" };
  }
  try {
    const secret = process.env["GOOGLE_SHEETS_WEBHOOK_SECRET"];
    const res = await fetch(webhookUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(secret ? { "x-webhook-secret": secret } : {}),
      },
      body: JSON.stringify({ entity: tab, action, record }),
    });
    return { synced: res.ok, provider: "webhook" };
  } catch (err) {
    return {
      synced: false,
      provider: "webhook",
      reason: err instanceof Error ? err.message : "Webhook failed",
    };
  }
}

export type SheetTranscriptPayload = {
  transcriptId: string;
  videoId: string;
  userId: string;
  transcriptText: string;
  language: string;
  transcriptionStatus: string;
  createdAt?: string | undefined;
};

/** Syncs video transcription status and transcript text to Google Sheets (VideoTranscripts + ActivityLogs) */
export async function syncTranscriptToGoogleSheets(
  action: "queued" | "processing" | "completed" | "failed",
  payload: SheetTranscriptPayload,
): Promise<SheetSyncResult> {
  const webhookUrl = process.env["GOOGLE_SHEETS_WEBHOOK_URL"];
  if (webhookUrl) {
    try {
      const secret = process.env["GOOGLE_SHEETS_WEBHOOK_SECRET"];
      const res = await fetch(webhookUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          ...(secret ? { "x-webhook-secret": secret } : {}),
        },
        body: JSON.stringify({
          entity: "VideoTranscripts",
          action: action === "queued" ? "insert" : "update",
          record: {
            transcript_id: payload.transcriptId,
            video_id: payload.videoId,
            transcript_text: payload.transcriptText,
            language: payload.language,
            transcription_status: payload.transcriptionStatus,
            created_at: payload.createdAt || new Date().toISOString(),
          },
        }),
      });
      return { synced: res.ok, provider: "webhook" };
    } catch (err) {
      return {
        synced: false,
        provider: "webhook",
        reason: err instanceof Error ? err.message : "Webhook failed",
      };
    }
  }

  if (!isSheetsConfigured()) {
    return { synced: false, reason: "Google Sheets environment variables not configured" };
  }

  try {
    const existing = await updateRecord("VideoTranscripts", "video_id", payload.videoId, {
      transcript_text: payload.transcriptText,
      language: payload.language,
      transcription_status: payload.transcriptionStatus,
    });

    if (!existing) {
      await insertRecord(
        "VideoTranscripts",
        {
          transcript_id: payload.transcriptId,
          video_id: payload.videoId,
          transcript_text: payload.transcriptText,
          language: payload.language,
          transcription_status: payload.transcriptionStatus,
          created_at: payload.createdAt || new Date().toISOString(),
        },
        ["video_id"],
      );
    }

    await insertRecord("ActivityLogs", {
      log_id: generateUniqueId("log"),
      user_id: payload.userId,
      action: `transcription.${action}`,
      entity_type: "VideoTranscripts",
      entity_id: payload.videoId,
      timestamp: new Date().toISOString(),
    });

    return { synced: true, provider: "sheets-api" };
  } catch (err) {
    return {
      synced: false,
      provider: "sheets-api",
      reason: err instanceof Error ? err.message : "Google Sheets API sync failed",
    };
  }
}
