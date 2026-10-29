import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from "react";
import {
  SAMPLE_VIDEOS,
  SAMPLE_NOTIFICATIONS,
  SAMPLE_MODERATION_REPORTS,
  SAMPLE_USERS,
  SAMPLE_PROCESSING_JOBS,
  SAMPLE_AUDIT_LOGS,
  SAMPLE_ROLE_PERMISSIONS,
  type Video,
  type UserProfile,
  type UserRole,
  type NotificationItem,
  type ModerationReport,
  type UserManagementItem,
  type ProcessingJob,
  type AuditLogItem,
  type RolePermission,
} from "./videos";

export type CmsDashboardStats = {
  totalVideos: number;
  publishedVideos: number;
  processingVideos: number;
  needsReviewVideos: number;
  failedVideos: number;
  draftVideos: number;
  totalViews: number;
  totalDurationSec: number;
  totalDurationMinutes: number;
  storageUsedBytes: number;
};

export type UploadVideoOptions = {
  title: string;
  description?: string;
  category?: string;
  durationSec?: number;
  visibility?: "public" | "unlisted" | "private";
  status?: string;
  filename?: string;
};

export type VideoStore = {
  // Video collection
  videos: Video[];
  loading: boolean;
  error: string | null;
  stats: CmsDashboardStats | null;
  refreshVideos: () => Promise<void>;
  addVideo: (v: Video) => Promise<Video | void>;
  uploadVideoFile: (
    file: File | Blob,
    options: UploadVideoOptions,
    onProgress?: (percent: number) => void
  ) => Promise<Video>;
  updateVideo: (id: string, partial: Partial<Video>) => Promise<Video | void>;
  rename: (id: string, title: string) => Promise<void>;
  toggleFavorite: (id: string) => void;
  remove: (id: string) => Promise<boolean>;
  addComment: (videoId: string, text: string, timestamp?: number) => void;

  // Active user & role simulation
  user: UserProfile | null;
  setUser: (u: UserProfile | null) => void;
  setRole: (role: UserRole) => void;

  // Notifications
  notifications: NotificationItem[];
  markNotificationRead: (id: string) => void;
  clearNotifications: () => void;

  // Moderator queue
  moderationReports: ModerationReport[];
  updateModerationStatus: (id: string, status: ModerationReport["status"], notes?: string) => void;

  // User management
  usersList: UserManagementItem[];
  updateUserRole: (userId: string, role: UserRole) => void;
  toggleUserStatus: (userId: string) => void;
  addUser: (newUser: { name: string; email: string; role: UserRole }) => void;

  // Processing jobs
  processingJobs: ProcessingJob[];
  retryJob: (id: string) => void;
  cancelJob: (id: string) => void;

  // Audit logs & reports
  auditLogs: AuditLogItem[];
  addAuditLog: (entry: Omit<AuditLogItem, "id" | "timestamp">) => void;

  // Role permissions
  permissions: RolePermission[];
  togglePermission: (permId: string, role: UserRole) => void;
};

const VideoStoreContext = createContext<VideoStore | null>(null);

export function VideoStoreProvider({ children }: { children: ReactNode }) {
  const [videos, setVideos] = useState<Video[]>(SAMPLE_VIDEOS);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [stats, setStats] = useState<CmsDashboardStats | null>(null);

  const [user, setUser] = useState<UserProfile | null>({
    id: "u-1",
    name: "Alex Morgan",
    email: "alex@example.com",
    role: "admin",
    title: "Product & Engineering Lead",
    timezone: "America/Los_Angeles (PST)",
  });

  const [notifications, setNotifications] = useState<NotificationItem[]>(SAMPLE_NOTIFICATIONS);
  const [moderationReports, setModerationReports] =
    useState<ModerationReport[]>(SAMPLE_MODERATION_REPORTS);
  const [usersList, setUsersList] = useState<UserManagementItem[]>(SAMPLE_USERS);
  const [processingJobs, setProcessingJobs] = useState<ProcessingJob[]>(SAMPLE_PROCESSING_JOBS);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>(SAMPLE_AUDIT_LOGS);
  const [permissions, setPermissions] = useState<RolePermission[]>(SAMPLE_ROLE_PERMISSIONS);

  // Fetch videos and stats from the backend
  const refreshVideos = useCallback(async () => {
    try {
      setError(null);
      const res = await fetch("/api/videos", {
        headers: {
          Authorization: `Bearer ${user?.id || "u-1"}`,
        },
      });

      if (!res.ok) {
        throw new Error(`Failed to fetch videos: HTTP ${res.status}`);
      }

      const data = await res.json();
      if (data && Array.isArray(data.videos)) {
        setVideos(data.videos);
      }
      if (data && data.stats) {
        setStats(data.stats);
      }
    } catch (err) {
      console.warn("Backend videos fetch error (using cache):", err);
      setError(err instanceof Error ? err.message : "Failed to load videos from server");
    } finally {
      setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    refreshVideos();
  }, [refreshVideos]);

  /**
   * Upload video file directly to the backend storage with real byte progress tracking.
   */
  const uploadVideoFile = useCallback(
    async (
      file: File | Blob,
      options: UploadVideoOptions,
      onProgress?: (percent: number) => void
    ): Promise<Video> => {
      return new Promise<Video>((resolve, reject) => {
        const formData = new FormData();
        const filename =
          options.filename ||
          (file instanceof File ? file.name : `recording-${Date.now()}.${file.type.includes("mp4") ? "mp4" : "webm"}`);

        formData.append("file", file, filename);
        formData.append("title", options.title.trim());
        if (options.description) formData.append("description", options.description.trim());
        if (options.category) formData.append("category", options.category);
        if (options.durationSec) formData.append("durationSec", String(options.durationSec));
        if (options.visibility) formData.append("visibility", options.visibility);
        if (options.status) formData.append("status", options.status);

        const xhr = new XMLHttpRequest();
        xhr.open("POST", "/api/videos/upload", true);
        xhr.setRequestHeader("Authorization", `Bearer ${user?.id || "u-1"}`);
        xhr.setRequestHeader("x-user-id", user?.id || "u-1");

        xhr.upload.onprogress = (event) => {
          if (event.lengthComputable) {
            const percentComplete = Math.round((event.loaded / event.total) * 100);
            onProgress?.(percentComplete);
          }
        };

        xhr.onload = () => {
          if (xhr.status >= 200 && xhr.status < 300) {
            try {
              const res = JSON.parse(xhr.responseText);
              if (res.success && res.video) {
                const uploadedVideo: Video = {
                  ...res.video,
                  playbackUrl: res.playbackUrl,
                };
                setVideos((prev) => [uploadedVideo, ...prev.filter((v) => v.id !== uploadedVideo.id)]);
                refreshVideos(); // background refresh stats
                addAuditLog({
                  actor: user?.name || "Alex Morgan",
                  actorEmail: user?.email || "alex@example.com",
                  action: "video.uploaded",
                  target: `Video: ${uploadedVideo.title} (${uploadedVideo.id})`,
                  ip: "127.0.0.1",
                  severity: "info",
                  details: `File size: ${Math.round((uploadedVideo.fileSize || 0) / 1024)} KB, Status: ${uploadedVideo.status}`,
                });
                resolve(uploadedVideo);
              } else {
                reject(new Error(res.error || "Failed to parse upload response"));
              }
            } catch (err) {
              reject(new Error("Invalid response from server"));
            }
          } else {
            let errorMsg = `Upload failed with status ${xhr.status}`;
            try {
              const errPayload = JSON.parse(xhr.responseText);
              if (errPayload.error) errorMsg = errPayload.error;
            } catch {
              // fallback to status
            }
            reject(new Error(errorMsg));
          }
        };

        xhr.onerror = () => {
          reject(new Error("Network connection error during upload. Please check your network and retry."));
        };

        xhr.send(formData);
      });
    },
    [user, refreshVideos]
  );

  const addVideo = async (v: Video) => {
    setVideos((vs) => [v, ...vs.filter((item) => item.id !== v.id)]);
    try {
      const res = await fetch("/api/videos", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${user?.id || "u-1"}`,
        },
        body: JSON.stringify(v),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.video) {
          setVideos((vs) => vs.map((item) => (item.id === v.id ? { ...item, ...data.video } : item)));
        }
        refreshVideos();
      }
    } catch (err) {
      console.warn("Backend video save error:", err);
    }
  };

  const update = (id: string, fn: (v: Video) => Video) =>
    setVideos((vs) => vs.map((v) => (v.id === id ? fn(v) : v)));

  const updateVideo = async (id: string, partial: Partial<Video>) => {
    update(id, (v) => ({ ...v, ...partial }));
    try {
      const res = await fetch(`/api/videos/${id}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${user?.id || "u-1"}`,
        },
        body: JSON.stringify(partial),
      });
      if (res.ok) {
        refreshVideos();
      }
    } catch (err) {
      console.warn("Failed to patch video on backend:", err);
    }
  };

  const rename = async (id: string, title: string) => {
    await updateVideo(id, { title });
  };

  const remove = async (id: string) => {
    const target = videos.find((v) => v.id === id);
    if (target?.blobUrl) URL.revokeObjectURL(target.blobUrl);
    setVideos((vs) => vs.filter((v) => v.id !== id));

    try {
      const res = await fetch(`/api/videos/${id}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${user?.id || "u-1"}`,
        },
      });
      if (res.ok) {
        refreshVideos();
        addAuditLog({
          actor: user?.name || "Alex Morgan",
          actorEmail: user?.email || "alex@example.com",
          action: "video.deleted",
          target: `Video ID: ${id}`,
          ip: "127.0.0.1",
          severity: "warning",
          details: `Video deleted from storage and metadata catalog.`,
        });
        return true;
      }
      return false;
    } catch (err) {
      console.warn("Failed to delete video on backend:", err);
      return false;
    }
  };

  const toggleFavorite = (id: string) => {
    const video = videos.find((v) => v.id === id);
    if (video) {
      updateVideo(id, { favorite: !video.favorite });
    }
  };

  const addComment = (videoId: string, text: string, timestamp?: number) => {
    const newComment = {
      id: `c-${Date.now()}`,
      author: user?.name || "Guest User",
      avatar: (user?.name || "GU").slice(0, 2).toUpperCase(),
      text,
      createdAt: "Just now",
      ...(timestamp !== undefined ? { timestamp } : {}),
    };
    update(videoId, (v) => ({
      ...v,
      comments: [newComment, ...(v.comments || [])],
    }));
  };

  const setRole = (role: UserRole) => {
    if (user) {
      setUser({ ...user, role });
      addAuditLog({
        actor: user.name,
        actorEmail: user.email,
        action: "role.switched_in_session",
        target: `Role changed to: ${role.toUpperCase()}`,
        ip: "127.0.0.1 (Local Session)",
        severity: "info",
        details: `Active viewing role updated to ${role} for UI permissions preview.`,
      });
    }
  };

  const markNotificationRead = (id: string) => {
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, read: true } : n)));
  };

  const clearNotifications = () => {
    setNotifications([]);
  };

  const updateModerationStatus = (
    id: string,
    status: ModerationReport["status"],
    notes?: string
  ) => {
    setModerationReports((prev) =>
      prev.map((r) => {
        if (r.id === id) {
          const updated: ModerationReport = {
            ...r,
            status,
          };
          if (notes) {
            updated.notes = notes;
          }
          return updated;
        }
        return r;
      })
    );
    addAuditLog({
      actor: user?.name || "Moderator",
      actorEmail: user?.email || "mod@loomstudio.internal",
      action: `moderation.${status}`,
      target: `Report ${id}`,
      ip: "127.0.0.1",
      severity: status === "rejected" ? "warning" : "info",
      details: notes || `Moderator marked report as ${status}.`,
    });
  };

  const updateUserRole = (userId: string, role: UserRole) => {
    setUsersList((prev) => prev.map((u) => (u.id === userId ? { ...u, role } : u)));
    addAuditLog({
      actor: user?.name || "Admin",
      actorEmail: user?.email || "admin@loomstudio.internal",
      action: "user.role_updated",
      target: `User ID: ${userId} -> ${role}`,
      ip: "127.0.0.1",
      severity: "warning",
      details: `Administrative role override to ${role}.`,
    });
  };

  const toggleUserStatus = (userId: string) => {
    setUsersList((prev) =>
      prev.map((u) =>
        u.id === userId
          ? {
              ...u,
              status: u.status === "active" ? "suspended" : "active",
            }
          : u
      )
    );
  };

  const addUser = (newUser: { name: string; email: string; role: UserRole }) => {
    const item: UserManagementItem = {
      id: `u-${Date.now()}`,
      name: newUser.name,
      email: newUser.email,
      role: newUser.role,
      status: "active",
      joinedAt: "Today",
      videosCount: 0,
      lastActive: "Just now",
    };
    setUsersList((prev) => [item, ...prev]);
    addAuditLog({
      actor: user?.name || "Admin",
      actorEmail: user?.email || "admin@loomstudio.internal",
      action: "user.invited",
      target: newUser.email,
      ip: "127.0.0.1",
      severity: "info",
      details: `Invited new user with role: ${newUser.role}.`,
    });
  };

  const retryJob = (id: string) => {
    setProcessingJobs((prev) =>
      prev.map((j) => {
        if (j.id === id) {
          const { error: _err, ...rest } = j;
          return {
            ...rest,
            status: "processing" as const,
            progress: 10,
            createdAt: "Just now",
          };
        }
        return j;
      })
    );
  };

  const cancelJob = (id: string) => {
    setProcessingJobs((prev) =>
      prev.map((j) =>
        j.id === id
          ? {
              ...j,
              status: "failed",
              error: "Cancelled by administrator.",
            }
          : j
      )
    );
  };

  const addAuditLog = (entry: Omit<AuditLogItem, "id" | "timestamp">) => {
    const newLog: AuditLogItem = {
      id: `log-${Date.now()}`,
      timestamp: new Date().toLocaleString(),
      ...entry,
    };
    setAuditLogs((prev) => [newLog, ...prev]);
  };

  const togglePermission = (permId: string, role: UserRole) => {
    setPermissions((prev) =>
      prev.map((p) =>
        p.id === permId
          ? {
              ...p,
              [role]: !p[role],
            }
          : p
      )
    );
  };

  return (
    <VideoStoreContext.Provider
      value={{
        videos,
        loading,
        error,
        stats,
        refreshVideos,
        addVideo,
        uploadVideoFile,
        updateVideo,
        rename,
        toggleFavorite,
        remove,
        addComment,
        user,
        setUser,
        setRole,
        notifications,
        markNotificationRead,
        clearNotifications,
        moderationReports,
        updateModerationStatus,
        usersList,
        updateUserRole,
        toggleUserStatus,
        addUser,
        processingJobs,
        retryJob,
        cancelJob,
        auditLogs,
        addAuditLog,
        permissions,
        togglePermission,
      }}
    >
      {children}
    </VideoStoreContext.Provider>
  );
}

export function useVideos() {
  const c = useContext(VideoStoreContext);
  if (!c) throw new Error("useVideos must be used inside VideoStoreProvider");
  return c;
}
