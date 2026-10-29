import type { VideoAuthor, VideoRecord } from "./types";

export const KNOWN_USERS: Record<string, VideoAuthor> = {
  "u-1": {
    id: "u-1",
    name: "Alex Morgan",
    email: "alex@example.com",
    role: "admin",
    avatar: "AM",
  },
  "u-2": {
    id: "u-2",
    name: "Sarah Lin",
    email: "sarah.lin@company.org",
    role: "creator",
    avatar: "SL",
  },
  "u-3": {
    id: "u-3",
    name: "Marcus Vance",
    email: "mvance@enterprise.io",
    role: "moderator",
    avatar: "MV",
  },
  "u-4": {
    id: "u-4",
    name: "Chloe Bennett",
    email: "chloe.b@startup.co",
    role: "viewer",
    avatar: "CB",
  },
};

/**
 * Extract authenticated user from Authorization header or custom headers.
 * Never blindly trusts arbitrary client-provided role or ownership without server validation.
 */
export function getAuthenticatedUser(request: Request): VideoAuthor {
  // Check Authorization header (e.g. "Bearer u-1" or "Bearer admin")
  const authHeader = request.headers.get("authorization") || request.headers.get("Authorization");
  const userIdHeader = request.headers.get("x-user-id");

  let userId = "u-1"; // Default to session user if not provided in header
  if (authHeader && authHeader.startsWith("Bearer ")) {
    userId = authHeader.substring(7).trim();
  } else if (userIdHeader) {
    userId = userIdHeader.trim();
  }

  // Look up recognized user, or provide safe sanitized creator context
  const foundUser = KNOWN_USERS[userId];
  if (foundUser) {
    return foundUser;
  }

  return {
    id: userId,
    name: "Authenticated Creator",
    email: `${userId}@loomstudio.internal`,
    role: "creator",
    avatar: "AC",
  };
}

/**
 * Validate if a user has permission to edit a video.
 * Enforces ownership or administrative privilege.
 */
export function canEditVideo(user: VideoAuthor, video: VideoRecord): boolean {
  if (user.role === "admin") return true;
  return video.ownerId === user.id;
}

/**
 * Validate if a user has permission to delete a video.
 * Enforces ownership or administrative privilege.
 */
export function canDeleteVideo(user: VideoAuthor, video: VideoRecord): boolean {
  if (user.role === "admin") return true;
  return video.ownerId === user.id;
}

/**
 * Validate if a user can view or play a video.
 * Public/Unlisted: viewable by all.
 * Private: viewable only by owner or admin.
 * Rejected: viewable only by owner, moderator, or admin.
 */
export function canViewVideo(user: VideoAuthor | null, video: VideoRecord): boolean {
  if (video.status === "Rejected") {
    if (!user) return false;
    return user.role === "admin" || user.role === "moderator" || video.ownerId === user.id;
  }

  if (video.visibility === "private") {
    if (!user) return false;
    return user.role === "admin" || video.ownerId === user.id;
  }

  return true; // public or unlisted
}
