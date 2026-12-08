import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { isSheetsConfigured, readRecords, type SheetTabName } from "./sheets";
import {
  isSupabaseConfigured,
  supabaseSelect,
  supabaseUpsert,
  type SupabaseTableName,
} from "./supabase";
import { recordActivityLog } from "./enterprise";

const EMAIL_REGEX = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/;

export const MIGRATABLE_TABS_ORDER: Array<{
  tab: SheetTabName;
  table: SupabaseTableName;
  pkField: string;
  uniqueField?: string;
}> = [
  { tab: "Users", table: "users", pkField: "id", uniqueField: "email" },
  { tab: "Categories", table: "categories", pkField: "id", uniqueField: "category_name" },
  { tab: "Tags", table: "tags", pkField: "id", uniqueField: "tag_name" },
  { tab: "Channels", table: "channels", pkField: "id" },
  { tab: "Groups", table: "groups", pkField: "id" },
  { tab: "Folders", table: "folders", pkField: "id" },
  { tab: "Videos", table: "videos", pkField: "id" },
  { tab: "VideoTags", table: "video_tags", pkField: "id" },
  { tab: "VideoTranscripts", table: "transcripts", pkField: "id", uniqueField: "video_id" },
  { tab: "ActivityLogs", table: "activity_logs", pkField: "id" },
];

export type TabMigrationStats = {
  tab: SheetTabName;
  table: SupabaseTableName;
  totalRead: number;
  valid: number;
  inserted: number;
  updated: number;
  skippedDuplicates: number;
  failed: number;
  errors: Array<{ rowIndex: number; reason: string }>;
};

export type MigrationReport = {
  id: string;
  status: "completed" | "partial" | "dry_run" | "awaiting_configuration" | "failed";
  dryRun: boolean;
  sheetsConfigured: boolean;
  supabaseConfigured: boolean;
  startedAt: string;
  completedAt: string;
  durationMs: number;
  sourceDeleted: false; // Guarantee: source Google Sheets rows are never deleted
  targetReset: false; // Guarantee: target database is never reset
  totals: {
    read: number;
    valid: number;
    inserted: number;
    updated: number;
    skippedDuplicates: number;
    failed: number;
  };
  tabs: TabMigrationStats[];
  message: string;
};

function getReportsPath(): string {
  return (
    process.env["MIGRATION_REPORTS_FILE"] ||
    path.join(process.cwd(), "data", "migration-reports.json")
  );
}

export function listMigrationReports(): MigrationReport[] {
  try {
    const file = getReportsPath();
    if (!fs.existsSync(file)) return [];
    const parsed = JSON.parse(fs.readFileSync(file, "utf-8"));
    return Array.isArray(parsed) ? (parsed as MigrationReport[]) : [];
  } catch {
    return [];
  }
}

function saveMigrationReport(report: MigrationReport): void {
  const file = getReportsPath();
  const dir = path.dirname(file);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  const existing = listMigrationReports();
  const next = [report, ...existing].slice(0, 50);
  const tmp = `${file}.tmp.${Date.now()}`;
  fs.writeFileSync(tmp, JSON.stringify(next, null, 2), "utf-8");
  fs.renameSync(tmp, file);
}

function sanitizePasswordHash(raw: string | undefined, rowKey: string): string {
  const trimmed = (raw || "").trim();
  // Never store plaintext passwords; if sheet contains an empty or redacted value, lock it safely
  if (trimmed && trimmed.includes(":") && trimmed.length >= 32) {
    return trimmed;
  }
  const digest = crypto.createHash("sha256").update(`migrated:${rowKey}`).digest("hex");
  return `!locked:${digest}`;
}

export function mapAndValidateSheetRow(
  tab: SheetTabName,
  row: Record<string, string>,
): { valid: true; mapped: Record<string, unknown> } | { valid: false; reason: string } {
  const isoOrNow = (val?: string) =>
    val && !Number.isNaN(Date.parse(val)) ? new Date(val).toISOString() : new Date().toISOString();

  switch (tab) {
    case "Users": {
      const id = (row["user_id"] || "").trim();
      const fullName = (row["full_name"] || "").trim();
      const email = (row["email"] || "").trim().toLowerCase();
      if (!id) return { valid: false, reason: "Missing user_id" };
      if (!fullName) return { valid: false, reason: "Missing full_name" };
      if (!EMAIL_REGEX.test(email)) return { valid: false, reason: `Invalid email: "${email}"` };
      const role = (row["role"] || "creator").trim().toLowerCase();
      const userCategory =
        role === "super_admin" || role === "admin"
          ? "super_admin"
          : (row["organization"] || "").trim()
            ? "organization"
            : "direct_user";
      return {
        valid: true,
        mapped: {
          id,
          email,
          full_name: fullName,
          phone: (row["phone"] || "").trim(),
          organization_name: (row["organization"] || "Personal Workspace").trim(),
          designation: (row["designation"] || "Member").trim(),
          user_category: userCategory,
          account_status: "active",
          password_hash: sanitizePasswordHash(row["password_hash"], `${id}:${email}`),
          created_at: isoOrNow(row["created_at"]),
          updated_at: new Date().toISOString(),
        },
      };
    }

    case "Categories": {
      const id = (row["category_id"] || "").trim();
      const name = (row["category_name"] || "").trim();
      if (!id || !name) return { valid: false, reason: "Missing category_id or category_name" };
      return {
        valid: true,
        mapped: {
          id,
          category_name: name,
          description: (row["description"] || "").trim(),
          created_at: isoOrNow(row["created_at"]),
        },
      };
    }

    case "Tags": {
      const id = (row["tag_id"] || "").trim();
      const name = (row["tag_name"] || "").trim();
      if (!id || !name) return { valid: false, reason: "Missing tag_id or tag_name" };
      return {
        valid: true,
        mapped: {
          id,
          tag_name: name,
          created_at: isoOrNow(row["created_at"]),
        },
      };
    }

    case "Channels": {
      const id = (row["channel_id"] || "").trim();
      const name = (row["channel_name"] || "").trim();
      if (!id || !name) return { valid: false, reason: "Missing channel_id or channel_name" };
      const vis = (row["visibility"] || "public").trim().toLowerCase();
      return {
        valid: true,
        mapped: {
          id,
          channel_name: name,
          description: (row["description"] || "").trim(),
          owner_id: (row["owner_id"] || "").trim() || null,
          visibility: vis === "internal" || vis === "private" ? vis : "public",
          created_at: isoOrNow(row["created_at"]),
        },
      };
    }

    case "Groups": {
      const id = (row["group_id"] || "").trim();
      const name = (row["group_name"] || "").trim();
      if (!id || !name) return { valid: false, reason: "Missing group_id or group_name" };
      return {
        valid: true,
        mapped: {
          id,
          group_name: name,
          description: (row["description"] || "").trim(),
          owner_id: (row["owner_id"] || "").trim() || null,
          created_at: isoOrNow(row["created_at"]),
        },
      };
    }

    case "Folders": {
      const id = (row["folder_id"] || "").trim();
      const name = (row["folder_name"] || "").trim();
      if (!id || !name) return { valid: false, reason: "Missing folder_id or folder_name" };
      return {
        valid: true,
        mapped: {
          id,
          folder_name: name,
          parent_folder_id: (row["parent_folder_id"] || "").trim() || null,
          owner_id: (row["owner_id"] || "").trim() || null,
          created_at: isoOrNow(row["created_at"]),
        },
      };
    }

    case "Videos": {
      const id = (row["video_id"] || "").trim();
      const title = (row["title"] || "").trim();
      const storageKey = (row["storage_key"] || "").trim();
      if (!id || !title || !storageKey) {
        return { valid: false, reason: "Missing video_id, title, or storage_key" };
      }
      const vis = (row["visibility"] || "public").trim().toLowerCase();
      const size = Math.max(0, Number.parseInt(row["file_size"] || "0", 10) || 0);
      const duration = Math.max(0, Number.parseInt(row["duration"] || "0", 10) || 0);
      return {
        valid: true,
        mapped: {
          id,
          title,
          description: (row["description"] || "").trim(),
          owner_id: (row["owner_id"] || "").trim() || null,
          original_filename: (row["original_filename"] || storageKey).trim(),
          storage_key: storageKey,
          storage_bucket: "loom-videos",
          file_size: size,
          mime_type: (row["mime_type"] || "video/webm").trim(),
          duration_sec: duration,
          visibility: vis === "unlisted" || vis === "private" ? vis : "public",
          status: (row["status"] || "Published").trim(),
          created_at: isoOrNow(row["created_at"]),
          updated_at: new Date().toISOString(),
        },
      };
    }

    case "VideoTags": {
      const videoId = (row["video_id"] || "").trim();
      const tagId = (row["tag_id"] || "").trim();
      if (!videoId || !tagId) return { valid: false, reason: "Missing video_id or tag_id" };
      return {
        valid: true,
        mapped: {
          id: `${videoId}:${tagId}`,
          video_id: videoId,
          tag_id: tagId,
          created_at: new Date().toISOString(),
        },
      };
    }

    case "VideoTranscripts": {
      const id = (row["transcript_id"] || "").trim();
      const videoId = (row["video_id"] || "").trim();
      if (!id || !videoId) return { valid: false, reason: "Missing transcript_id or video_id" };
      const allowedStatuses = new Set([
        "Not Started",
        "Queued",
        "Processing",
        "Completed",
        "Failed",
      ]);
      const status = allowedStatuses.has((row["transcription_status"] || "").trim())
        ? (row["transcription_status"] || "").trim()
        : "Completed";
      return {
        valid: true,
        mapped: {
          id,
          video_id: videoId,
          transcript_text: row["transcript_text"] || "",
          language: (row["language"] || "en").trim(),
          transcription_status: status,
          created_at: isoOrNow(row["created_at"]),
          updated_at: new Date().toISOString(),
        },
      };
    }

    case "ActivityLogs": {
      const id = (row["log_id"] || "").trim();
      const action = (row["action"] || "").trim();
      if (!id || !action) return { valid: false, reason: "Missing log_id or action" };
      return {
        valid: true,
        mapped: {
          id,
          user_id: (row["user_id"] || "").trim() || null,
          action,
          entity_type: (row["entity_type"] || "General").trim(),
          entity_id: (row["entity_id"] || "").trim() || id,
          created_at: isoOrNow(row["timestamp"]),
        },
      };
    }
  }
}

export async function runSheetsToSupabaseMigration(options?: {
  dryRun?: boolean | undefined;
  tabs?: SheetTabName[] | undefined;
  actorId?: string | undefined;
  actorName?: string | undefined;
  actorEmail?: string | undefined;
  sourceRecordsOverride?: Partial<Record<SheetTabName, Record<string, string>[]>> | undefined;
}): Promise<MigrationReport> {
  const startedMs = Date.now();
  const startedAt = new Date(startedMs).toISOString();
  const sheetsConfigured = isSheetsConfigured() || Boolean(options?.sourceRecordsOverride);
  const supabaseConfigured = isSupabaseConfigured();
  const dryRun = options?.dryRun ?? !supabaseConfigured;

  if (!sheetsConfigured) {
    const completedAt = new Date().toISOString();
    const report: MigrationReport = {
      id: `mig-${startedMs}-${crypto.randomBytes(2).toString("hex")}`,
      status: "awaiting_configuration",
      dryRun: true,
      sheetsConfigured: false,
      supabaseConfigured,
      startedAt,
      completedAt,
      durationMs: Date.now() - startedMs,
      sourceDeleted: false,
      targetReset: false,
      totals: { read: 0, valid: 0, inserted: 0, updated: 0, skippedDuplicates: 0, failed: 0 },
      tabs: [],
      message:
        "Google Sheets credentials are not configured yet. Configure GOOGLE_SHEETS_SPREADSHEET_ID, GOOGLE_SERVICE_ACCOUNT_EMAIL, and GOOGLE_PRIVATE_KEY (and SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY) in .env to run live import.",
    };
    saveMigrationReport(report);
    return report;
  }

  const targetDefs = options?.tabs?.length
    ? MIGRATABLE_TABS_ORDER.filter((t) => options.tabs?.includes(t.tab))
    : MIGRATABLE_TABS_ORDER;

  const tabStats: TabMigrationStats[] = [];

  for (const def of targetDefs) {
    const rawRows = options?.sourceRecordsOverride
      ? (options.sourceRecordsOverride[def.tab] ?? [])
      : await readRecords<Record<string, string>>(def.tab);

    const seenPks = new Set<string>();
    const seenUniques = new Set<string>();
    const validRows: Record<string, unknown>[] = [];
    const errors: Array<{ rowIndex: number; reason: string }> = [];
    let skippedDuplicates = 0;

    rawRows.forEach((rawRow, idx) => {
      const check = mapAndValidateSheetRow(def.tab, rawRow);
      if (!check.valid) {
        errors.push({ rowIndex: idx + 2, reason: check.reason });
        return;
      }

      const pkVal = String(check.mapped[def.pkField] || "");
      const uniqueVal = def.uniqueField
        ? String(check.mapped[def.uniqueField] || "").toLowerCase()
        : "";

      if (seenPks.has(pkVal) || (uniqueVal && seenUniques.has(uniqueVal))) {
        skippedDuplicates++;
        return;
      }

      seenPks.add(pkVal);
      if (uniqueVal) seenUniques.add(uniqueVal);
      validRows.push(check.mapped);
    });

    let inserted = 0;
    let updated = 0;
    let failed = errors.length;

    if (!dryRun && supabaseConfigured && validRows.length > 0) {
      try {
        const existingRows = await supabaseSelect<Record<string, unknown>>(
          def.table,
          `select=${def.pkField}&limit=1000`,
        );
        const existingPks = new Set(existingRows.map((r) => String(r[def.pkField] || "")));

        for (const row of validRows) {
          if (existingPks.has(String(row[def.pkField] || ""))) {
            updated++;
          } else {
            inserted++;
          }
        }

        await supabaseUpsert(def.table, validRows, def.pkField);

        // Record migration validation summary inside validation_results
        await supabaseUpsert(
          "validation_results",
          [
            {
              id: `val-${def.tab}-${startedMs}`,
              entity_type: def.table,
              entity_id: def.tab,
              rule_name: "sheets_to_supabase_import",
              is_valid: errors.length === 0,
              severity: errors.length > 0 ? "warning" : "info",
              details: `read=${rawRows.length}, valid=${validRows.length}, inserted=${inserted}, updated=${updated}, duplicates=${skippedDuplicates}, failed=${errors.length}`,
            },
          ],
          "id",
        ).catch(() => undefined);
      } catch (err) {
        failed += validRows.length;
        inserted = 0;
        updated = 0;
        errors.push({
          rowIndex: 0,
          reason: err instanceof Error ? err.message : "Supabase upsert failed",
        });
      }
    }

    tabStats.push({
      tab: def.tab,
      table: def.table,
      totalRead: rawRows.length,
      valid: validRows.length,
      inserted,
      updated,
      skippedDuplicates,
      failed,
      errors,
    });
  }

  const totals = tabStats.reduce(
    (acc, t) => ({
      read: acc.read + t.totalRead,
      valid: acc.valid + t.valid,
      inserted: acc.inserted + t.inserted,
      updated: acc.updated + t.updated,
      skippedDuplicates: acc.skippedDuplicates + t.skippedDuplicates,
      failed: acc.failed + t.failed,
    }),
    { read: 0, valid: 0, inserted: 0, updated: 0, skippedDuplicates: 0, failed: 0 },
  );

  const status: MigrationReport["status"] = dryRun
    ? "dry_run"
    : totals.failed === 0
      ? "completed"
      : totals.inserted + totals.updated > 0
        ? "partial"
        : "failed";

  const report: MigrationReport = {
    id: `mig-${startedMs}-${crypto.randomBytes(2).toString("hex")}`,
    status,
    dryRun,
    sheetsConfigured,
    supabaseConfigured,
    startedAt,
    completedAt: new Date().toISOString(),
    durationMs: Date.now() - startedMs,
    sourceDeleted: false,
    targetReset: false,
    totals,
    tabs: tabStats,
    message: dryRun
      ? `Validated ${totals.valid}/${totals.read} spreadsheet records (${totals.skippedDuplicates} duplicates, ${totals.failed} invalid) without modifying databases.`
      : `Migrated ${totals.inserted} inserted and ${totals.updated} updated records into Supabase (${totals.skippedDuplicates} duplicates skipped, ${totals.failed} failed). Source Google Sheet untouched.`,
  };

  saveMigrationReport(report);

  if (options?.actorId) {
    recordActivityLog({
      userId: options.actorId,
      actorName: options.actorName || "Super Admin",
      actorEmail: options.actorEmail || "admin@loomstudio.io",
      userCategory: "super_admin",
      action: `migration.${status}`,
      entityType: "SupabaseMigration",
      entityId: report.id,
      details: report.message,
    });
  }

  return report;
}
