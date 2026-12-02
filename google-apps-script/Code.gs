// Paste this file into Google Sheets -> Extensions -> Apps Script -> Code.gs
// Then click Deploy -> New deployment -> Web app (Execute as: Me, Who has access: Anyone)
// Copy the /exec Web app URL into your .env / Vercel Environment Variables as GOOGLE_SHEETS_WEBHOOK_URL

const SCHEMA = {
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
};

function getOrCreateSheet(ss, tabName) {
  let sheet = ss.getSheetByName(tabName);
  if (!sheet) {
    sheet = ss.insertSheet(tabName);
  }
  const headers = SCHEMA[tabName];
  if (headers && sheet.getLastRow() === 0) {
    sheet.appendRow(headers);
  }
  return sheet;
}

function upsertRow(sheet, headers, idCol, obj) {
  const values = sheet.getDataRange().getValues();
  const idIdx = headers.indexOf(idCol);
  const rowData = headers.map((h) =>
    obj[h] !== undefined && obj[h] !== null ? String(obj[h]) : "",
  );

  if (idIdx !== -1 && obj[idCol]) {
    for (let r = 1; r < values.length; r++) {
      if (String(values[r][idIdx]) === String(obj[idCol])) {
        sheet.getRange(r + 1, 1, 1, headers.length).setValues([rowData]);
        return;
      }
    }
  }
  sheet.appendRow(rowData);
}

function deleteRowById(sheet, headers, idCol, idVal) {
  const values = sheet.getDataRange().getValues();
  const idIdx = headers.indexOf(idCol);
  if (idIdx === -1) return;
  for (let r = values.length - 1; r >= 1; r--) {
    if (String(values[r][idIdx]) === String(idVal)) {
      sheet.deleteRow(r + 1);
    }
  }
}

function doGet() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  Object.keys(SCHEMA).forEach((tab) => getOrCreateSheet(ss, tab));
  return ContentService.createTextOutput(
    JSON.stringify({ ok: true, tabs: Object.keys(SCHEMA) }),
  ).setMimeType(ContentService.MimeType.JSON);
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const body = JSON.parse(e.postData.contents || "{}");

    if (body.entity === "user" && body.user) {
      const sheet = getOrCreateSheet(ss, "Users");
      const u = body.user;
      upsertRow(sheet, SCHEMA.Users, "user_id", {
        user_id: u.id,
        full_name: u.name,
        email: u.email,
        phone: u.phone || "",
        organization: u.organization || "",
        designation: u.designation || "",
        password_hash: u.passwordHash || "[redacted]",
        role: u.role || "creator",
        created_at: u.createdAt || new Date().toISOString(),
      });
    } else if (body.entity === "video" && body.video) {
      const sheet = getOrCreateSheet(ss, "Videos");
      const v = body.video;
      if (body.action === "delete") {
        deleteRowById(sheet, SCHEMA.Videos, "video_id", v.id);
      } else {
        upsertRow(sheet, SCHEMA.Videos, "video_id", {
          video_id: v.id,
          title: v.title,
          description: v.description || "",
          owner_id: v.ownerId,
          original_filename: v.originalFilename || "",
          storage_key: v.storageKey || "",
          file_size: v.fileSize || 0,
          mime_type: v.mimeType || "",
          duration: v.durationSec || 0,
          category_id: v.category || "",
          visibility: v.visibility || "public",
          status: v.status || "Published",
          created_at: v.createdAt || new Date().toISOString(),
        });
      }
    } else if (body.entity && SCHEMA[body.entity] && body.record) {
      const tab = body.entity;
      const headers = SCHEMA[tab];
      const idCol = headers[0];
      const sheet = getOrCreateSheet(ss, tab);
      if (body.action === "delete") {
        deleteRowById(sheet, headers, idCol, body.record[idCol]);
      } else {
        upsertRow(sheet, headers, idCol, body.record);
      }
    }

    return ContentService.createTextOutput(JSON.stringify({ synced: true })).setMimeType(
      ContentService.MimeType.JSON,
    );
  } catch (err) {
    return ContentService.createTextOutput(
      JSON.stringify({ synced: false, error: String(err) }),
    ).setMimeType(ContentService.MimeType.JSON);
  } finally {
    lock.releaseLock();
  }
}
