import {
  listVideos,
  getVideoById,
  createVideo,
  updateVideo,
  deleteVideo,
  getCmsDashboardStats,
} from "./db";
import {
  saveVideoFile,
  deleteVideoFile,
  streamVideoFile,
  generateSignedPlaybackToken,
  verifySignedPlaybackToken,
  MAX_VIDEO_FILE_SIZE,
  ALLOWED_MIME_TYPES,
  videoFileExists,
} from "./storage";
import { getAuthenticatedUser, canEditVideo, canDeleteVideo, canViewVideo } from "./auth";
import type { VideoRecord, VideoStatus, VideoVisibility } from "./types";

function jsonResponse(data: unknown, status: number = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });
}

function errorResponse(message: string, status: number = 400): Response {
  return new Response(JSON.stringify({ error: message, success: false }), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store",
    },
  });
}

/**
 * Main API request dispatcher for /api/* routes
 */
export async function handleApiRequest(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const pathname = url.pathname;
  const method = request.method.toUpperCase();

  // CORS support for API consumers
  if (method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: {
        "Access-Control-Allow-Origin": "*",
        "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type, Authorization, x-user-id, Range",
      },
    });
  }

  try {
    // 1. GET /api/stats - CMS platform metrics
    if (pathname === "/api/stats" && method === "GET") {
      const stats = getCmsDashboardStats();
      return jsonResponse(stats);
    }

    // 2. GET /api/videos - List videos + stats
    if (pathname === "/api/videos" && method === "GET") {
      const search = url.searchParams.get("search") || undefined;
      const status = url.searchParams.get("status") || undefined;
      const visibility = url.searchParams.get("visibility") || undefined;
      const authorId = url.searchParams.get("authorId") || undefined;

      const videos = listVideos({ search, status, visibility, authorId });
      const stats = getCmsDashboardStats();
      return jsonResponse({ videos, stats });
    }

    // 3. POST /api/videos - Create video record
    if (pathname === "/api/videos" && method === "POST") {
      const user = getAuthenticatedUser(request);
      const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;

      if (!body || !body["title"] || typeof body["title"] !== "string" || !body["title"].trim()) {
        return errorResponse("Video title is required and cannot be empty", 400);
      }

      const id =
        typeof body["id"] === "string"
          ? body["id"]
          : `rec-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
      const status: VideoStatus =
        typeof body["status"] === "string" ? (body["status"] as VideoStatus) : "Published";
      const visibility: VideoVisibility =
        typeof body["visibility"] === "string" ? (body["visibility"] as VideoVisibility) : "public";

      const newRecord: VideoRecord = {
        id,
        title: (body["title"] as string).trim(),
        description: typeof body["description"] === "string" ? body["description"].trim() : "",
        ownerId: user.id,
        author: user,
        originalFilename: typeof body["originalFilename"] === "string" ? body["originalFilename"] : `${id}.webm`,
        storageKey: typeof body["storageKey"] === "string" ? body["storageKey"] : `${id}.webm`,
        fileSize: typeof body["fileSize"] === "number" ? body["fileSize"] : 0,
        mimeType: typeof body["mimeType"] === "string" ? body["mimeType"] : "video/webm",
        durationSec: typeof body["durationSec"] === "number" ? body["durationSec"] : 0,
        thumbnailUrl: typeof body["thumbnailUrl"] === "string" ? body["thumbnailUrl"] : undefined,
        hue: typeof body["hue"] === "number" ? body["hue"] : Math.floor(Math.random() * 360),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        status,
        moderationStatus: status === "Needs Review" ? "Pending" : "Approved",
        visibility,
        views: 0,
        favorite: false,
        shared: visibility !== "private",
        isSample: false,
        category: typeof body["category"] === "string" ? body["category"] : "General",
        tags: Array.isArray(body["tags"]) ? (body["tags"] as string[]) : ["Recording"],
        chapters: Array.isArray(body["chapters"]) ? (body["chapters"] as { time: number; title: string }[]) : [],
        transcript: Array.isArray(body["transcript"]) ? (body["transcript"] as { time: number; text: string }[]) : [],
        comments: [],
      };

      createVideo(newRecord);
      return jsonResponse({ video: newRecord, success: true }, 201);
    }

    // 4. POST /api/videos/upload - Upload video file with actual binary persistence
    if (pathname === "/api/videos/upload" && method === "POST") {
      const user = getAuthenticatedUser(request);

      let formData: FormData;
      try {
        formData = await request.formData();
      } catch (err) {
        return errorResponse("Invalid multipart/form-data payload", 400);
      }

      const file = formData.get("file");
      if (!file || typeof file === "string") {
        return errorResponse("No video file was uploaded. Field 'file' is required.", 400);
      }

      const fileObj = file as File;
      const originalFilename = fileObj.name || "video.webm";
      const mimeType = fileObj.type || "video/webm";
      const fileSize = fileObj.size;

      // Validate file size limit
      if (fileSize > MAX_VIDEO_FILE_SIZE) {
        return errorResponse(
          `File size exceeds maximum limit of ${Math.round(MAX_VIDEO_FILE_SIZE / (1024 * 1024))} MB.`,
          413
        );
      }

      // Validate MIME type
      const isMimeAllowed = Array.from(ALLOWED_MIME_TYPES).some((t) => {
        const prefix = t.split(";")[0];
        return prefix ? mimeType.startsWith(prefix) : false;
      });
      if (!isMimeAllowed && !mimeType.startsWith("video/")) {
        return errorResponse(
          `Invalid file format: '${mimeType}'. Supported video formats include WebM, MP4, QuickTime (MOV), and MKV.`,
          415
        );
      }

      // Read binary buffer
      const arrayBuffer = await fileObj.arrayBuffer();
      const buffer = Buffer.from(arrayBuffer);

      // Extract metadata fields from form data
      const title = (formData.get("title") as string)?.trim() || originalFilename.replace(/\.[^/.]+$/, "");
      const description = (formData.get("description") as string)?.trim() || "Uploaded to Loom Studio CMS";
      const category = (formData.get("category") as string)?.trim() || "Product Walkthroughs";
      const durationSec = parseInt((formData.get("durationSec") as string) || "0", 10);
      const visibility = ((formData.get("visibility") as string) || "public") as VideoVisibility;
      const status = ((formData.get("status") as string) || "Published") as VideoStatus;

      const videoId = `vid-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
      const fileExt = pathExt(originalFilename) || (mimeType.includes("mp4") ? "mp4" : "webm");
      const storageKey = `${videoId}.${fileExt}`;

      // Persist to private object storage
      await saveVideoFile(storageKey, buffer);

      // Save metadata to database
      const record: VideoRecord = {
        id: videoId,
        title,
        description,
        ownerId: user.id,
        author: user,
        originalFilename,
        storageKey,
        fileSize,
        mimeType,
        durationSec: durationSec > 0 ? durationSec : 30, // Default duration if not measured
        thumbnailUrl: undefined,
        hue: Math.floor(Math.random() * 360),
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
        status,
        moderationStatus: status === "Needs Review" ? "Pending" : "Approved",
        visibility,
        views: 0,
        favorite: false,
        shared: visibility !== "private",
        isSample: false,
        category,
        tags: ["Upload", category],
        chapters: [],
        transcript: [],
        comments: [],
      };

      createVideo(record);

      const playbackToken = generateSignedPlaybackToken(videoId);
      const playbackUrl = `/api/videos/${videoId}/playback?token=${playbackToken}`;

      return jsonResponse(
        {
          success: true,
          video: record,
          playbackUrl,
          message: "Video uploaded and processed successfully",
        },
        201
      );
    }

    // Dynamic routes: /api/videos/:id, /api/videos/:id/playback, /api/videos/:id/token
    const videoRouteMatch = pathname.match(/^\/api\/videos\/([^/]+)(\/(playback|token))?$/);
    if (videoRouteMatch) {
      const videoId = videoRouteMatch[1];
      if (!videoId) {
        return errorResponse("Missing video ID in route", 400);
      }
      const subAction = videoRouteMatch[3]; // undefined, "playback", or "token"

      const video = getVideoById(videoId);
      if (!video) {
        return errorResponse("Video not found", 404);
      }

      // Sub-route: GET /api/videos/:id/playback - Stream video
      if (subAction === "playback" && method === "GET") {
        const token = url.searchParams.get("token");
        const user = getAuthenticatedUser(request);

        // Security check
        const isTokenValid = verifySignedPlaybackToken(videoId, token);
        const hasAccess = isTokenValid || canViewVideo(user, video);

        if (!hasAccess) {
          return errorResponse("Unauthorized: This video is private or restricted.", 403);
        }

        // Increment views in background if start of video
        const range = request.headers.get("range");
        if (!range || range.startsWith("bytes=0-")) {
          updateVideo(videoId, { views: (video.views || 0) + 1 });
        }

        // If file exists in storage, stream it
        if (videoFileExists(video.storageKey)) {
          return streamVideoFile(video.storageKey, video.mimeType, range);
        }

        // If it's a sample video or in-memory blob not yet written to disk, notify
        return errorResponse("No media binary file available on storage for this entry.", 404);
      }

      // Sub-route: GET /api/videos/:id/token - Generate signed playback token
      if (subAction === "token" && method === "GET") {
        const user = getAuthenticatedUser(request);
        if (!canViewVideo(user, video)) {
          return errorResponse("Forbidden: You do not have permission to generate playback tokens for this video.", 403);
        }

        const token = generateSignedPlaybackToken(videoId, 3600);
        const playbackUrl = `/api/videos/${videoId}/playback?token=${token}`;
        return jsonResponse({ token, playbackUrl, expiresInSec: 3600 });
      }

      // Main route: GET /api/videos/:id - Video Details
      if (!subAction && method === "GET") {
        const user = getAuthenticatedUser(request);
        if (!canViewVideo(user, video)) {
          return errorResponse("Forbidden: You do not have permission to view this video.", 403);
        }

        const token = generateSignedPlaybackToken(videoId);
        const playbackUrl = `/api/videos/${videoId}/playback?token=${token}`;
        return jsonResponse({ video, playbackUrl });
      }

      // Main route: PATCH /api/videos/:id - Update Video Metadata
      if (!subAction && method === "PATCH") {
        const user = getAuthenticatedUser(request);
        if (!canEditVideo(user, video)) {
          return errorResponse("Forbidden: You do not have permission to edit this video.", 403);
        }

        const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
        if (!body) return errorResponse("Invalid JSON payload", 400);

        const patchData: Partial<VideoRecord> = {};
        if (body["title"] !== undefined) patchData.title = String(body["title"]).trim();
        if (body["description"] !== undefined) patchData.description = String(body["description"]).trim();
        if (typeof body["visibility"] === "string") patchData.visibility = body["visibility"] as VideoVisibility;
        if (typeof body["category"] === "string") patchData.category = body["category"];
        if (Array.isArray(body["tags"])) patchData.tags = body["tags"] as string[];
        if (typeof body["hue"] === "number") patchData.hue = body["hue"];
        if (typeof body["status"] === "string") patchData.status = body["status"] as VideoStatus;
        if (typeof body["favorite"] === "boolean") patchData.favorite = body["favorite"];
        if (typeof body["shared"] === "boolean") patchData.shared = body["shared"];
        if (typeof body["durationSec"] === "number") patchData.durationSec = body["durationSec"];

        const updated = updateVideo(videoId, patchData);

        return jsonResponse({ video: updated, success: true });
      }

      // Main route: DELETE /api/videos/:id - Delete Video
      if (!subAction && method === "DELETE") {
        const user = getAuthenticatedUser(request);
        if (!canDeleteVideo(user, video)) {
          return errorResponse("Forbidden: You do not have permission to delete this video.", 403);
        }

        // Delete physical file
        if (video.storageKey) {
          await deleteVideoFile(video.storageKey);
        }

        const deleted = deleteVideo(videoId);
        return jsonResponse({ success: deleted, id: videoId });
      }
    }

    return errorResponse(`Endpoint not found: ${method} ${pathname}`, 404);
  } catch (err) {
    console.error("API error:", err);
    return errorResponse(err instanceof Error ? err.message : "Internal Server Error", 500);
  }
}

function pathExt(filename: string): string {
  const idx = filename.lastIndexOf(".");
  return idx > 0 ? filename.substring(idx + 1).toLowerCase() : "";
}
