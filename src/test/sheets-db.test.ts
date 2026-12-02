import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { generateUniqueId, SHEET_SCHEMA, testSheetsConnection } from "@/server/sheets";
import { metadataRepository } from "@/server/db-adapter";
import { handleApiRequest } from "@/server/api";

describe("Google Sheets Metadata Database & Modular Adapter", () => {
  it("defines all 10 required spreadsheet tabs and exact column headers", () => {
    expect(Object.keys(SHEET_SCHEMA)).toEqual([
      "Users",
      "Videos",
      "Categories",
      "Tags",
      "VideoTags",
      "Channels",
      "Groups",
      "Folders",
      "VideoTranscripts",
      "ActivityLogs",
    ]);
    expect(SHEET_SCHEMA.Users).toContain("password_hash");
    expect(SHEET_SCHEMA.Videos).toContain("storage_key");
    expect(SHEET_SCHEMA.ActivityLogs).toContain("log_id");
  });

  it("reports unconfigured status truthfully when credentials are absent", async () => {
    delete process.env["GOOGLE_SHEETS_SPREADSHEET_ID"];
    delete process.env["GOOGLE_SERVICE_ACCOUNT_EMAIL"];
    delete process.env["GOOGLE_PRIVATE_KEY"];

    const status = await testSheetsConnection();
    expect(status.configured).toBe(false);
    expect(status.connected).toBe(false);
    expect(status.missingTabs.length).toBe(10);
  });

  it("performs CRUD, search, unique ID generation, and duplicate prevention via modular repository", async () => {
    const tmpFile = path.join(os.tmpdir(), `loom-entities-test-${Date.now()}.json`);
    process.env["CMS_ENTITIES_DB_FILE"] = tmpFile;

    try {
      const id1 = generateUniqueId("cat");
      const id2 = generateUniqueId("cat");
      expect(id1).not.toBe(id2);

      // Insert category
      const first = await metadataRepository.insert(
        "Categories",
        {
          category_id: id1,
          category_name: "Engineering Demos",
          description: "Code walkthroughs",
          created_at: new Date().toISOString(),
        },
        ["category_name"],
      );
      expect(first.inserted).toBe(true);

      // Prevent duplicate category name (case-insensitive)
      const dup = await metadataRepository.insert(
        "Categories",
        {
          category_id: id2,
          category_name: "engineering demos",
          description: "Duplicate",
          created_at: new Date().toISOString(),
        },
        ["category_name"],
      );
      expect(dup.inserted).toBe(false);
      expect(dup.record["category_id"]).toBe(id1);

      // Search
      const found = await metadataRepository.search("Categories", "walkthrough");
      expect(found.length).toBe(1);

      // Update
      const updated = await metadataRepository.update("Categories", "category_id", id1, {
        description: "Updated walkthroughs",
      });
      expect(updated?.["description"]).toBe("Updated walkthroughs");

      // Delete
      const removed = await metadataRepository.remove("Categories", "category_id", id1);
      expect(removed).toBe(true);
      const after = await metadataRepository.list("Categories");
      expect(after.length).toBe(0);
    } finally {
      if (fs.existsSync(tmpFile)) {
        fs.unlinkSync(tmpFile);
      }
    }
  });

  it("exposes /api/sheets/status and /api/cms/:tab endpoints", async () => {
    const tmpFile = path.join(os.tmpdir(), `loom-api-entities-${Date.now()}.json`);
    process.env["CMS_ENTITIES_DB_FILE"] = tmpFile;

    try {
      const statusRes = await handleApiRequest(
        new Request("http://localhost/api/sheets/status", { method: "GET" }),
      );
      expect(statusRes.status).toBe(200);
      const statusJson = (await statusRes.json()) as {
        configured: boolean;
        schemaTabs: string[];
      };
      expect(statusJson.configured).toBe(false);
      expect(statusJson.schemaTabs.length).toBe(10);

      const postRes = await handleApiRequest(
        new Request("http://localhost/api/cms/Tags", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: "Bearer u-1",
          },
          body: JSON.stringify({ tag_name: "Architecture" }),
        }),
      );
      expect(postRes.status).toBe(201);

      const getRes = await handleApiRequest(
        new Request("http://localhost/api/cms/Tags?search=arch", { method: "GET" }),
      );
      expect(getRes.status).toBe(200);
      const getData = (await getRes.json()) as { records: Record<string, string>[] };
      expect(getData.records.length).toBe(1);
    } finally {
      if (fs.existsSync(tmpFile)) {
        fs.unlinkSync(tmpFile);
      }
    }
  });
});
