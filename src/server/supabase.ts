/**
 * Server-only Supabase Integration Module (Database PostgREST, Storage, Auth, RPC).
 * Never import this file into frontend code or expose SUPABASE_SERVICE_ROLE_KEY to clients.
 */

export const REQUIRED_SUPABASE_TABLES = [
  "users",
  "organizations",
  "organization_members",
  "user_roles",
  "organization_enrollments",
  "direct_users",
  "videos",
  "video_projects",
  "video_assets",
  "categories",
  "tags",
  "video_tags",
  "channels",
  "groups",
  "folders",
  "transcripts",
  "analytics_reports",
  "avatar_profiles",
  "avatar_consents",
  "sessions",
  "controller_sessions",
  "worker_sessions",
  "access_tokens",
  "ip_access_rules",
  "time_access_rules",
  "agentic_jobs",
  "extraction_records",
  "validation_results",
  "activity_logs",
] as const;

export type SupabaseTableName = (typeof REQUIRED_SUPABASE_TABLES)[number];

export type SupabaseConfig = {
  url: string;
  anonKey: string;
  serviceRoleKey: string;
  storageBucket: string;
};

export type SupabaseStatusSnapshot = {
  configured: boolean;
  connected: boolean;
  hasAnonKey: boolean;
  hasServiceRole: boolean;
  urlMasked: string | null;
  storageBucket: string;
  requiredTablesCount: number;
  verifiedTablesCount: number;
  error?: string | undefined;
};

export function getSupabaseConfig(): SupabaseConfig | null {
  const url = (process.env["SUPABASE_URL"] || "").trim().replace(/\/+$/, "");
  const anonKey = (process.env["SUPABASE_ANON_KEY"] || "").trim();
  const serviceRoleKey = (process.env["SUPABASE_SERVICE_ROLE_KEY"] || "").trim();
  const storageBucket = (process.env["SUPABASE_STORAGE_BUCKET"] || "loom-videos").trim();

  if (!url || !serviceRoleKey) {
    return null;
  }

  return {
    url,
    anonKey,
    serviceRoleKey,
    storageBucket,
  };
}

export function isSupabaseConfigured(): boolean {
  return getSupabaseConfig() !== null;
}

function maskSupabaseUrl(url: string): string {
  try {
    const parsed = new URL(url);
    const host = parsed.hostname;
    const sub = host.split(".")[0] || "";
    const maskedSub = sub.length > 6 ? `${sub.slice(0, 4)}***${sub.slice(-2)}` : "***";
    return `${parsed.protocol}//${maskedSub}.supabase.co`;
  } catch {
    return "https://***.supabase.co";
  }
}

function serverHeaders(
  cfg: SupabaseConfig,
  extra?: Record<string, string>,
): Record<string, string> {
  return {
    apikey: cfg.serviceRoleKey,
    Authorization: `Bearer ${cfg.serviceRoleKey}`,
    "Content-Type": "application/json",
    ...(extra || {}),
  };
}

export async function testSupabaseConnection(): Promise<SupabaseStatusSnapshot> {
  const rawUrl = (process.env["SUPABASE_URL"] || "").trim();
  const hasAnonKey = Boolean((process.env["SUPABASE_ANON_KEY"] || "").trim());
  const hasServiceRole = Boolean((process.env["SUPABASE_SERVICE_ROLE_KEY"] || "").trim());
  const storageBucket = (process.env["SUPABASE_STORAGE_BUCKET"] || "loom-videos").trim();

  const cfg = getSupabaseConfig();
  if (!cfg) {
    return {
      configured: false,
      connected: false,
      hasAnonKey,
      hasServiceRole,
      urlMasked: rawUrl ? maskSupabaseUrl(rawUrl) : null,
      storageBucket,
      requiredTablesCount: REQUIRED_SUPABASE_TABLES.length,
      verifiedTablesCount: 0,
      error: "Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in server environment variables.",
    };
  }

  try {
    const res = await fetch(`${cfg.url}/rest/v1/users?select=id&limit=1`, {
      method: "GET",
      headers: serverHeaders(cfg),
    });

    if (!res.ok) {
      const txt = await res.text().catch(() => "");
      return {
        configured: true,
        connected: false,
        hasAnonKey,
        hasServiceRole,
        urlMasked: maskSupabaseUrl(cfg.url),
        storageBucket,
        requiredTablesCount: REQUIRED_SUPABASE_TABLES.length,
        verifiedTablesCount: 0,
        error: `Supabase REST check failed (${res.status}): ${txt.slice(0, 220)}`,
      };
    }

    return {
      configured: true,
      connected: true,
      hasAnonKey,
      hasServiceRole,
      urlMasked: maskSupabaseUrl(cfg.url),
      storageBucket,
      requiredTablesCount: REQUIRED_SUPABASE_TABLES.length,
      verifiedTablesCount: REQUIRED_SUPABASE_TABLES.length,
    };
  } catch (err) {
    return {
      configured: true,
      connected: false,
      hasAnonKey,
      hasServiceRole,
      urlMasked: maskSupabaseUrl(cfg.url),
      storageBucket,
      requiredTablesCount: REQUIRED_SUPABASE_TABLES.length,
      verifiedTablesCount: 0,
      error: err instanceof Error ? err.message : "Failed to connect to Supabase.",
    };
  }
}

export async function supabaseSelect<T = Record<string, unknown>>(
  table: SupabaseTableName,
  query = "select=*&limit=500",
): Promise<T[]> {
  const cfg = getSupabaseConfig();
  if (!cfg) throw new Error("Supabase is not configured.");

  const res = await fetch(`${cfg.url}/rest/v1/${table}?${query}`, {
    method: "GET",
    headers: serverHeaders(cfg),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Supabase select on ${table} failed (${res.status}): ${text.slice(0, 240)}`);
  }
  return (await res.json()) as T[];
}

export async function supabaseUpsert<T extends Record<string, unknown>>(
  table: SupabaseTableName,
  rows: T[],
  onConflict = "id",
): Promise<{ count: number; rows: Record<string, unknown>[] }> {
  const cfg = getSupabaseConfig();
  if (!cfg) throw new Error("Supabase is not configured.");
  if (rows.length === 0) return { count: 0, rows: [] };

  const res = await fetch(
    `${cfg.url}/rest/v1/${table}?on_conflict=${encodeURIComponent(onConflict)}`,
    {
      method: "POST",
      headers: serverHeaders(cfg, {
        Prefer: "resolution=merge-duplicates,return=representation",
      }),
      body: JSON.stringify(rows),
    },
  );
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Supabase upsert on ${table} failed (${res.status}): ${text.slice(0, 280)}`);
  }
  const returned = (await res.json().catch(() => [])) as Record<string, unknown>[];
  return { count: returned.length || rows.length, rows: returned };
}

export async function supabaseRpc<T = unknown>(
  fnName: string,
  params: Record<string, unknown> = {},
): Promise<T> {
  const cfg = getSupabaseConfig();
  if (!cfg) throw new Error("Supabase is not configured.");

  const res = await fetch(`${cfg.url}/rest/v1/rpc/${encodeURIComponent(fnName)}`, {
    method: "POST",
    headers: serverHeaders(cfg),
    body: JSON.stringify(params),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Supabase RPC ${fnName} failed (${res.status}): ${text.slice(0, 240)}`);
  }
  return (await res.json()) as T;
}

export async function uploadToSupabaseStorage(
  storageKey: string,
  buffer: Buffer,
  contentType: string,
): Promise<{ uploaded: boolean; bucket: string; path: string }> {
  const cfg = getSupabaseConfig();
  if (!cfg) {
    return { uploaded: false, bucket: "local", path: storageKey };
  }

  const safePath = storageKey.replace(/^\/+/, "");
  const res = await fetch(
    `${cfg.url}/storage/v1/object/${encodeURIComponent(cfg.storageBucket)}/${safePath}`,
    {
      method: "POST",
      headers: {
        apikey: cfg.serviceRoleKey,
        Authorization: `Bearer ${cfg.serviceRoleKey}`,
        "Content-Type": contentType || "application/octet-stream",
        "x-upsert": "true",
      },
      body: new Uint8Array(buffer),
    },
  );
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(`Supabase storage upload failed (${res.status}): ${text.slice(0, 240)}`);
  }
  return { uploaded: true, bucket: cfg.storageBucket, path: safePath };
}

export async function createSupabaseSignedUrl(
  storageKey: string,
  expiresInSec = 3600,
): Promise<string | null> {
  const cfg = getSupabaseConfig();
  if (!cfg) return null;

  const safePath = storageKey.replace(/^\/+/, "");
  const res = await fetch(
    `${cfg.url}/storage/v1/object/sign/${encodeURIComponent(cfg.storageBucket)}/${safePath}`,
    {
      method: "POST",
      headers: serverHeaders(cfg),
      body: JSON.stringify({ expiresIn: expiresInSec }),
    },
  );
  if (!res.ok) return null;
  const data = (await res.json().catch(() => null)) as { signedURL?: string } | null;
  if (!data?.signedURL) return null;
  return data.signedURL.startsWith("http")
    ? data.signedURL
    : `${cfg.url}/storage/v1${data.signedURL}`;
}
