export type VideoStatus =
  | "Draft"
  | "Uploading"
  | "Processing"
  | "Needs Review"
  | "Published"
  | "Rejected"
  | "Failed";

export type VideoModerationStatus = "Pending" | "Approved" | "Rejected" | "Escalated";

export type VideoVisibility = "public" | "unlisted" | "private";

export type VideoAuthor = {
  id: string;
  name: string;
  email: string;
  avatar?: string | undefined;
  role?: string | undefined;
};

export type VideoRecord = {
  id: string;
  title: string;
  description: string;
  ownerId: string;
  author: VideoAuthor;
  originalFilename: string;
  storageKey: string;
  fileSize: number;
  mimeType: string;
  durationSec: number;
  thumbnailUrl?: string | undefined;
  hue: number;
  createdAt: string;
  updatedAt: string;
  status: VideoStatus;
  moderationStatus: VideoModerationStatus;
  visibility: VideoVisibility;
  views: number;
  favorite: boolean;
  shared: boolean;
  isSample: boolean;
  category: string;
  tags: string[];
  chapters?: { time: number; title: string }[] | undefined;
  transcript?: { time: number; text: string }[] | undefined;
  comments?: {
    id: string;
    author: string;
    avatar?: string | undefined;
    text: string;
    createdAt: string;
    timestamp?: number | undefined;
  }[] | undefined;
};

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
