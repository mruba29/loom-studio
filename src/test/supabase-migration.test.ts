import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";

describe("Supabase Schema, RLS Security & Google Sheets Data Migration", () => {
  let tempDir: string;
  let origEnv: NodeJS.ProcessEnv;

  beforeEach(() => {
    origEnv = { ...process.env };
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "loom-supa-test-"));
    process.env["MIGRATION_REPORTS_FILE"] = path.join(tempDir, "migration-reports.json");
    process.env["ENTERPRISE_DATABASE_FILE"] = path.join(tempDir, "enterprise-db.json");
    delete process.env["SUPABASE_URL"];
    delete process.env["SUPABASE_ANON_KEY"];
    delete process.env["SUPABASE_SERVICE_ROLE_KEY"];
  });

  afterEach(() => {
    vi.restoreAllMocks();
    process.env = origEnv;
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  it("defines all 29 Supabase tables, 11 SQL validation functions, and RLS policies", async () => {
    const { REQUIRED_SUPABASE_TABLES } = await import("../server/supabase");
    expect(REQUIRED_SUPABASE_TABLES.length).toBe(29);

    const schemaSql = fs.readFileSync(
      path.join(process.cwd(), "supabase", "migrations", "001_schema.sql"),
      "utf-8",
    );
    const fnSql = fs.readFileSync(
      path.join(process.cwd(), "supabase", "migrations", "002_validation_functions.sql"),
      "utf-8",
    );
    const rlsSql = fs.readFileSync(
      path.join(process.cwd(), "supabase", "migrations", "003_rls_and_storage.sql"),
      "utf-8",
    );

    for (const table of REQUIRED_SUPABASE_TABLES) {
      expect(schemaSql).toContain(`CREATE TABLE IF NOT EXISTS public.${table}`);
      expect(rlsSql).toContain(`ALTER TABLE public.${table} ENABLE ROW LEVEL SECURITY`);
    }

    for (const fn of [
      "fn_validate_email",
      "fn_validate_user",
      "fn_validate_organization",
      "fn_check_duplicate_record",
      "fn_validate_role",
      "fn_validate_enrollment",
      "fn_validate_session",
      "fn_validate_token",
      "fn_validate_ip_access",
      "fn_validate_time_access",
      "fn_validate_extraction",
    ]) {
      expect(fnSql).toContain(`FUNCTION public.${fn}`);
    }
  });

  it("protects Supabase status & migration endpoints from non-Super Admins and never leaks service-role keys", async () => {
    process.env["SUPABASE_URL"] = "https://myprojectid.supabase.co";
    process.env["SUPABASE_SERVICE_ROLE_KEY"] = "sb_secret_never_leak_this_key";

    const { handleApiRequest } = await import("../server/api");

    const forbiddenStatus = await handleApiRequest(
      new Request("http://localhost/api/enterprise/supabase/status", {
        headers: { "x-user-id": "u-2" },
      }),
    );
    expect(forbiddenStatus.status).toBe(403);

    const forbiddenMig = await handleApiRequest(
      new Request("http://localhost/api/enterprise/migration/sheets-to-supabase", {
        method: "POST",
        headers: { "x-user-id": "u-2" },
      }),
    );
    expect(forbiddenMig.status).toBe(403);

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify([{ id: "u-1" }]), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    const okStatus = await handleApiRequest(
      new Request("http://localhost/api/enterprise/supabase/status", {
        headers: { "x-user-id": "u-1" },
      }),
    );
    expect(okStatus.status).toBe(200);
    const bodyText = await okStatus.text();
    expect(bodyText).not.toContain("sb_secret_never_leak_this_key");
    const parsed = JSON.parse(bodyText) as { connected: boolean; requiredTablesCount: number };
    expect(parsed.connected).toBe(true);
    expect(parsed.requiredTablesCount).toBe(29);
  });

  it("maps, validates, deduplicates, and upserts Google Sheets rows to Supabase without deleting source records", async () => {
    process.env["SUPABASE_URL"] = "https://myprojectid.supabase.co";
    process.env["SUPABASE_SERVICE_ROLE_KEY"] = "sb_secret_test_key";

    const { runSheetsToSupabaseMigration, listMigrationReports } =
      await import("../server/migration");

    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      const url = typeof input === "string" ? input : input.toString();
      if (init?.method === "GET" && url.includes("/rest/v1/users")) {
        return new Response(JSON.stringify([{ id: "usr-existing" }]), { status: 200 });
      }
      if (init?.method === "GET") {
        return new Response(JSON.stringify([]), { status: 200 });
      }
      return new Response(JSON.stringify([{ ok: true }]), { status: 201 });
    });

    const report = await runSheetsToSupabaseMigration({
      dryRun: false,
      actorId: "u-1",
      sourceRecordsOverride: {
        Users: [
          {
            user_id: "usr-existing",
            full_name: "Ruba",
            email: "ruba@loom.io",
            password_hash: "[redacted]",
            role: "admin",
          },
          {
            user_id: "usr-dup-email",
            full_name: "Duplicate Email",
            email: "ruba@loom.io",
            password_hash: "[redacted]",
            role: "creator",
          },
          {
            user_id: "usr-bad-email",
            full_name: "Invalid User",
            email: "not-an-email",
            role: "creator",
          },
        ],
        Videos: [
          {
            video_id: "vid-100",
            title: "Imported Demo",
            owner_id: "usr-existing",
            storage_key: "vid-100.webm",
            file_size: "2048",
            duration: "45",
            visibility: "private",
            status: "Published",
          },
        ],
        Categories: [{ category_id: "cat-1", category_name: "Engineering" }],
        Tags: [{ tag_id: "tag-1", tag_name: "Onboarding" }],
        VideoTags: [{ video_id: "vid-100", tag_id: "tag-1" }],
        Channels: [{ channel_id: "ch-1", channel_name: "Product", owner_id: "usr-existing" }],
        Groups: [{ group_id: "grp-1", group_name: "Core Team", owner_id: "usr-existing" }],
        Folders: [{ folder_id: "fld-1", folder_name: "Q4 Demos", owner_id: "usr-existing" }],
        VideoTranscripts: [
          {
            transcript_id: "tr-1",
            video_id: "vid-100",
            transcript_text: "Hello team",
            language: "en",
            transcription_status: "Completed",
          },
        ],
        ActivityLogs: [
          {
            log_id: "log-1",
            user_id: "usr-existing",
            action: "video.uploaded",
            entity_type: "Videos",
            entity_id: "vid-100",
            timestamp: "2026-12-05T10:00:00Z",
          },
        ],
      },
    });

    expect(report.sourceDeleted).toBe(false);
    expect(report.targetReset).toBe(false);
    expect(report.status).toBe("partial"); // 1 invalid email row in Users
    expect(report.totals.read).toBe(12);
    expect(report.totals.skippedDuplicates).toBe(1);
    expect(report.totals.failed).toBe(1);
    expect(report.totals.updated).toBe(1); // usr-existing
    expect(report.totals.inserted).toBe(9);

    // Ensure [redacted] password was converted to locked hash, never plaintext
    const userUpsertCall = fetchSpy.mock.calls.find(
      ([u, opts]) =>
        typeof u === "string" &&
        u.includes("/rest/v1/users?on_conflict=id") &&
        opts?.method === "POST",
    );
    const upsertedUsers = JSON.parse(String(userUpsertCall?.[1]?.body || "[]")) as Array<{
      password_hash: string;
    }>;
    expect(upsertedUsers[0]?.password_hash.startsWith("!locked:")).toBe(true);

    // Report is persisted
    expect(listMigrationReports().length).toBe(1);
  });
});
