import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import {
  Folder,
  FolderPlus,
  Tv,
  Layers,
  Tag,
  Bookmark,
  Search,
  Plus,
  Trash2,
  Edit3,
  ChevronRight,
  ArrowRight,
  Lock,
  Globe,
  Building2,
  Check,
  X,
  Loader2,
  AlertCircle,
  Play,
} from "lucide-react";
import { useVideos } from "@/lib/video-store";
import { formatDuration, type Video } from "@/lib/videos";

export const Route = createFileRoute("/_shell/organize")({
  head: () => ({
    meta: [
      { title: "Video Organization & Channels — Loom Studio" },
      {
        name: "description",
        content: "Organize videos with nested folders, channels, groups, categories, and tags.",
      },
    ],
  }),
  component: OrganizePage,
});

type OrgTab = "folders" | "channels" | "groups" | "categories" | "tags";

type CategoryRow = {
  category_id: string;
  category_name: string;
  description: string;
  created_at: string;
};

type TagRow = {
  tag_id: string;
  tag_name: string;
  created_at: string;
};

type ChannelRow = {
  channel_id: string;
  channel_name: string;
  description: string;
  owner_id: string;
  visibility: "public" | "internal" | "private";
  created_at: string;
};

type GroupRow = {
  group_id: string;
  group_name: string;
  description: string;
  owner_id: string;
  created_at: string;
};

type FolderRow = {
  folder_id: string;
  folder_name: string;
  parent_folder_id: string;
  owner_id: string;
  created_at: string;
};

function OrganizePage() {
  const { videos, user, updateVideo } = useVideos();
  const [activeTab, setActiveTab] = useState<OrgTab>("folders");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Backend-persisted organization entities
  const [folders, setFolders] = useState<FolderRow[]>([]);
  const [channels, setChannels] = useState<ChannelRow[]>([]);
  const [groups, setGroups] = useState<GroupRow[]>([]);
  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [tags, setTags] = useState<TagRow[]>([]);

  // Active selections
  const [currentFolderId, setCurrentFolderId] = useState<string>("");
  const [selectedChannelId, setSelectedChannelId] = useState<string>("");
  const [selectedGroupId, setSelectedGroupId] = useState<string>("");
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>("all");
  const [selectedTagFilter, setSelectedTagFilter] = useState<string>("all");

  // Creation / edit inputs
  const [newFolderName, setNewFolderName] = useState("");
  const [renamingFolderId, setRenamingFolderId] = useState<string | null>(null);
  const [renameFolderVal, setRenameFolderVal] = useState("");

  const [newChannelName, setNewChannelName] = useState("");
  const [newChannelDesc, setNewChannelDesc] = useState("");
  const [newChannelVisibility, setNewChannelVisibility] = useState<
    "public" | "internal" | "private"
  >("public");

  const [newGroupName, setNewGroupName] = useState("");
  const [newGroupDesc, setNewGroupDesc] = useState("");

  const [newCategoryName, setNewCategoryName] = useState("");
  const [newCategoryDesc, setNewCategoryDesc] = useState("");
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [editCategoryName, setEditCategoryName] = useState("");
  const [editCategoryDesc, setEditCategoryDesc] = useState("");

  const [newTagName, setNewTagName] = useState("");
  const [tagDraftByVideo, setTagDraftByVideo] = useState<Record<string, string>>({});

  const canCreate = user?.role !== "viewer";
  const authHeaders = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${user?.id || "u-1"}`,
  };

  const fetchAllOrgData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [fRes, chRes, gRes, cRes, tRes] = await Promise.all([
        fetch("/api/cms/Folders", { headers: authHeaders, credentials: "include" }),
        fetch("/api/cms/Channels", { headers: authHeaders, credentials: "include" }),
        fetch("/api/cms/Groups", { headers: authHeaders, credentials: "include" }),
        fetch("/api/cms/Categories", { headers: authHeaders, credentials: "include" }),
        fetch("/api/cms/Tags", { headers: authHeaders, credentials: "include" }),
      ]);
      const [fData, chData, gData, cData, tData] = await Promise.all([
        fRes.json(),
        chRes.json(),
        gRes.json(),
        cRes.json(),
        tRes.json(),
      ]);

      setFolders((fData.records || []) as FolderRow[]);
      setChannels((chData.records || []) as ChannelRow[]);
      setGroups((gData.records || []) as GroupRow[]);
      setCategories((cData.records || []) as CategoryRow[]);
      setTags((tData.records || []) as TagRow[]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load organization data.");
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, user?.role]);

  useEffect(() => {
    fetchAllOrgData();
  }, [fetchAllOrgData]);

  const apiMutate = async (url: string, method: "POST" | "PATCH" | "DELETE", body?: unknown) => {
    setError(null);
    const res = await fetch(url, {
      method,
      headers: authHeaders,
      credentials: "include",
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
    const data = (await res.json()) as { error?: string };
    if (!res.ok) {
      throw new Error(data.error || `Request failed (HTTP ${res.status})`);
    }
    return data;
  };

  // --- FOLDERS ---
  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim()) return;
    try {
      await apiMutate("/api/cms/Folders", "POST", {
        folder_name: newFolderName.trim(),
        parent_folder_id: currentFolderId,
      });
      setNewFolderName("");
      await fetchAllOrgData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create folder.");
    }
  };

  const handleRenameFolder = async (folderId: string) => {
    if (!renameFolderVal.trim()) return;
    try {
      await apiMutate(`/api/cms/Folders/${folderId}`, "PATCH", {
        folder_name: renameFolderVal.trim(),
      });
      setRenamingFolderId(null);
      setRenameFolderVal("");
      await fetchAllOrgData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not rename folder.");
    }
  };

  const handleDeleteFolder = async (folderId: string, name: string) => {
    if (!confirm(`Delete folder "${name}"? Child folders and videos will move up safely.`)) return;
    try {
      await apiMutate(`/api/cms/Folders/${folderId}`, "DELETE");
      if (currentFolderId === folderId) setCurrentFolderId("");
      await fetchAllOrgData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete folder.");
    }
  };

  const folderBreadcrumbs: FolderRow[] = [];
  let cursorId = currentFolderId;
  let guard = 0;
  while (cursorId && guard < 10) {
    const found = folders.find((f) => f.folder_id === cursorId);
    if (!found) break;
    folderBreadcrumbs.unshift(found);
    cursorId = found.parent_folder_id || "";
    guard++;
  }

  const childFolders = folders.filter(
    (f) =>
      (f.parent_folder_id || "") === currentFolderId &&
      f.folder_name.toLowerCase().includes(search.toLowerCase()),
  );
  const folderVideos = videos.filter(
    (v) =>
      (v.folderId || "") === currentFolderId &&
      v.title.toLowerCase().includes(search.toLowerCase()),
  );

  // --- CHANNELS ---
  const handleCreateChannel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newChannelName.trim()) return;
    try {
      await apiMutate("/api/cms/Channels", "POST", {
        channel_name: newChannelName.trim(),
        description: newChannelDesc.trim(),
        visibility: newChannelVisibility,
      });
      setNewChannelName("");
      setNewChannelDesc("");
      await fetchAllOrgData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create channel.");
    }
  };

  const handleDeleteChannel = async (id: string, name: string) => {
    if (!confirm(`Delete channel "${name}"?`)) return;
    try {
      await apiMutate(`/api/cms/Channels/${id}`, "DELETE");
      if (selectedChannelId === id) setSelectedChannelId("");
      await fetchAllOrgData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete channel.");
    }
  };

  const toggleVideoInChannel = async (v: Video, channelId: string) => {
    const current = v.channelIds || [];
    const next = current.includes(channelId)
      ? current.filter((id) => id !== channelId)
      : [...current, channelId];
    await updateVideo(v.id, { channelIds: next });
  };

  // --- GROUPS ---
  const handleCreateGroup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newGroupName.trim()) return;
    try {
      await apiMutate("/api/cms/Groups", "POST", {
        group_name: newGroupName.trim(),
        description: newGroupDesc.trim(),
      });
      setNewGroupName("");
      setNewGroupDesc("");
      await fetchAllOrgData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create group.");
    }
  };

  const handleDeleteGroup = async (id: string, name: string) => {
    if (!confirm(`Delete group "${name}"?`)) return;
    try {
      await apiMutate(`/api/cms/Groups/${id}`, "DELETE");
      if (selectedGroupId === id) setSelectedGroupId("");
      await fetchAllOrgData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete group.");
    }
  };

  const toggleVideoInGroup = async (v: Video, groupId: string) => {
    const current = v.groupIds || [];
    const next = current.includes(groupId)
      ? current.filter((id) => id !== groupId)
      : [...current, groupId];
    await updateVideo(v.id, { groupIds: next });
  };

  // --- CATEGORIES ---
  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCategoryName.trim()) return;
    try {
      await apiMutate("/api/cms/Categories", "POST", {
        category_name: newCategoryName.trim(),
        description: newCategoryDesc.trim(),
      });
      setNewCategoryName("");
      setNewCategoryDesc("");
      await fetchAllOrgData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create category.");
    }
  };

  const handleSaveCategory = async (catId: string) => {
    if (!editCategoryName.trim()) return;
    try {
      await apiMutate(`/api/cms/Categories/${catId}`, "PATCH", {
        category_name: editCategoryName.trim(),
        description: editCategoryDesc.trim(),
      });
      setEditingCategoryId(null);
      await fetchAllOrgData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update category.");
    }
  };

  const handleDeleteCategory = async (catId: string, name: string) => {
    if (!confirm(`Delete category "${name}"?`)) return;
    try {
      await apiMutate(`/api/cms/Categories/${catId}`, "DELETE");
      await fetchAllOrgData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete category.");
    }
  };

  // --- TAGS ---
  const handleCreateTag = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTagName.trim()) return;
    try {
      await apiMutate("/api/cms/Tags", "POST", { tag_name: newTagName.trim() });
      setNewTagName("");
      await fetchAllOrgData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create tag.");
    }
  };

  const handleDeleteTag = async (tagId: string) => {
    try {
      await apiMutate(`/api/cms/Tags/${tagId}`, "DELETE");
      await fetchAllOrgData();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete tag.");
    }
  };

  const handleAddVideoTag = async (v: Video) => {
    const raw = (tagDraftByVideo[v.id] || "").trim();
    if (!raw) return;
    const current = v.tags || [];
    if (!current.includes(raw)) {
      await updateVideo(v.id, { tags: [...current, raw] });
      await apiMutate("/api/cms/Tags", "POST", { tag_name: raw }).catch(() => {});
      await fetchAllOrgData();
    }
    setTagDraftByVideo((prev) => ({ ...prev, [v.id]: "" }));
  };

  const handleRemoveVideoTag = async (v: Video, tagToRemove: string) => {
    await updateVideo(v.id, {
      tags: (v.tags || []).filter((t) => t !== tagToRemove),
    });
  };

  const allCategoryNames = Array.from(
    new Set([
      ...categories.map((c) => c.category_name),
      ...videos.map((v) => v.category || "General"),
    ]),
  );
  const allTagNames = Array.from(
    new Set([...tags.map((t) => t.tag_name), ...videos.flatMap((v) => v.tags || [])]),
  );

  const selectedChannel = channels.find((c) => c.channel_id === selectedChannelId);
  const selectedGroup = groups.find((g) => g.group_id === selectedGroupId);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight sm:text-3xl text-foreground">
            Video Organization & Channels
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Organize your library with nested folders, channels, groups, categories, and tags.
          </p>
        </div>

        <div className="relative w-full sm:w-64">
          <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search items or videos…"
            className="input-field pl-8 py-1.5 text-xs"
          />
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto border-b pb-1 text-xs font-bold">
        {(
          [
            { id: "folders", label: "Folders", icon: Folder },
            { id: "channels", label: "Channels", icon: Tv },
            { id: "groups", label: "Groups", icon: Layers },
            { id: "categories", label: "Categories", icon: Bookmark },
            { id: "tags", label: "Tags", icon: Tag },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id)}
            className={`flex items-center gap-2 rounded-t-xl px-4 py-2.5 transition whitespace-nowrap ${
              activeTab === t.id
                ? "border-b-2 border-primary text-primary bg-primary/5"
                : "text-muted-foreground hover:text-foreground"
            }`}
          >
            <t.icon className="h-4 w-4" />
            <span>{t.label}</span>
          </button>
        ))}
      </div>

      {error && (
        <div className="flex items-center justify-between rounded-2xl border border-destructive/40 bg-destructive/10 p-3 text-xs font-semibold text-destructive">
          <span className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {error}
          </span>
          <button type="button" onClick={() => setError(null)} className="underline text-[11px]">
            Dismiss
          </button>
        </div>
      )}

      {loading ? (
        <div className="p-12 text-center space-y-2">
          <Loader2 className="h-7 w-7 animate-spin mx-auto text-primary" />
          <p className="text-xs text-muted-foreground">Loading organization workspace…</p>
        </div>
      ) : (
        <>
          {/* TAB 1: NESTED FOLDERS */}
          {activeTab === "folders" && (
            <div className="space-y-5">
              {/* Breadcrumbs + Create Folder */}
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 rounded-2xl border bg-card p-4 shadow-card">
                <div className="flex flex-wrap items-center gap-1.5 text-xs font-semibold">
                  <button
                    type="button"
                    onClick={() => setCurrentFolderId("")}
                    className={`rounded-lg px-2 py-1 hover:bg-muted ${
                      currentFolderId === "" ? "text-primary font-bold" : "text-muted-foreground"
                    }`}
                  >
                    Root Library
                  </button>
                  {folderBreadcrumbs.map((b) => (
                    <span key={b.folder_id} className="inline-flex items-center gap-1">
                      <ChevronRight className="h-3.5 w-3.5 text-muted-foreground" />
                      <button
                        type="button"
                        onClick={() => setCurrentFolderId(b.folder_id)}
                        className={`rounded-lg px-2 py-1 hover:bg-muted ${
                          currentFolderId === b.folder_id
                            ? "text-primary font-bold"
                            : "text-muted-foreground"
                        }`}
                      >
                        {b.folder_name}
                      </button>
                    </span>
                  ))}
                </div>

                {canCreate && (
                  <form onSubmit={handleCreateFolder} className="flex items-center gap-2">
                    <input
                      value={newFolderName}
                      onChange={(e) => setNewFolderName(e.target.value)}
                      placeholder={currentFolderId ? "New subfolder name…" : "New folder name…"}
                      className="input-field py-1.5 text-xs w-48"
                    />
                    <button type="submit" className="btn btn-primary py-1.5 px-3 text-xs">
                      <FolderPlus className="h-3.5 w-3.5" /> Create Folder
                    </button>
                  </form>
                )}
              </div>

              {/* Subfolders Grid */}
              {childFolders.length > 0 && (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {childFolders.map((f) => {
                    const isOwnerOrAdmin = user?.role === "admin" || f.owner_id === user?.id;
                    return (
                      <div
                        key={f.folder_id}
                        className="rounded-2xl border bg-card p-4 shadow-card space-y-2 hover:border-primary/50 transition"
                      >
                        {renamingFolderId === f.folder_id ? (
                          <div className="flex items-center gap-1.5">
                            <input
                              value={renameFolderVal}
                              onChange={(e) => setRenameFolderVal(e.target.value)}
                              className="input-field py-1 text-xs"
                            />
                            <button
                              type="button"
                              onClick={() => handleRenameFolder(f.folder_id)}
                              className="btn btn-primary p-1.5"
                            >
                              <Check className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setRenamingFolderId(null)}
                              className="btn btn-ghost p-1.5"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => setCurrentFolderId(f.folder_id)}
                              className="flex items-center gap-2 text-left min-w-0 flex-1"
                            >
                              <Folder className="h-5 w-5 text-primary shrink-0" />
                              <span className="truncate text-sm font-bold text-foreground">
                                {f.folder_name}
                              </span>
                            </button>
                            {isOwnerOrAdmin && (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setRenamingFolderId(f.folder_id);
                                    setRenameFolderVal(f.folder_name);
                                  }}
                                  className="btn btn-ghost p-1"
                                  title="Rename folder"
                                >
                                  <Edit3 className="h-3.5 w-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteFolder(f.folder_id, f.folder_name)}
                                  className="btn btn-ghost p-1 text-destructive"
                                  title="Delete folder safely"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                        <p className="text-[11px] text-muted-foreground">
                          {videos.filter((v) => v.folderId === f.folder_id).length} video(s)
                        </p>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Videos in Current Folder + Move Between Folders */}
              <div className="rounded-3xl border bg-card p-5 shadow-card space-y-3">
                <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  Videos in{" "}
                  {currentFolderId ? folderBreadcrumbs.at(-1)?.folder_name : "Root Library"} (
                  {folderVideos.length})
                </h2>

                {folderVideos.length === 0 ? (
                  <p className="text-xs text-muted-foreground py-6 text-center">
                    No videos in this folder yet.
                  </p>
                ) : (
                  <div className="divide-y">
                    {folderVideos.map((v) => {
                      const canEdit = user?.role === "admin" || v.ownerId === user?.id;
                      return (
                        <div
                          key={v.id}
                          className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <Link
                              to="/videos/$videoId"
                              params={{ videoId: v.id }}
                              className="grid h-10 w-16 shrink-0 place-items-center rounded-lg text-white"
                              style={{
                                background: `linear-gradient(135deg, oklch(0.6 0.18 ${v.hue}), oklch(0.45 0.2 ${v.hue + 30}))`,
                              }}
                            >
                              <Play className="h-3.5 w-3.5 fill-current" />
                            </Link>
                            <div className="min-w-0">
                              <Link
                                to="/videos/$videoId"
                                params={{ videoId: v.id }}
                                className="text-xs font-bold text-foreground hover:text-primary truncate block"
                              >
                                {v.title}
                              </Link>
                              <p className="text-[11px] text-muted-foreground">
                                {formatDuration(v.durationSec)} · {v.category || "General"}
                              </p>
                            </div>
                          </div>

                          {canEdit && (
                            <div className="flex items-center gap-2">
                              <span className="text-[11px] text-muted-foreground">Move to:</span>
                              <select
                                value={v.folderId || ""}
                                onChange={(e) =>
                                  updateVideo(v.id, { folderId: e.target.value || undefined })
                                }
                                className="input-field py-1 text-xs w-44"
                              >
                                <option value="">Root Library</option>
                                {folders.map((f) => (
                                  <option key={f.folder_id} value={f.folder_id}>
                                    {f.folder_name}
                                  </option>
                                ))}
                              </select>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: CHANNELS */}
          {activeTab === "channels" && (
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="lg:col-span-5 space-y-4">
                {canCreate && (
                  <form
                    onSubmit={handleCreateChannel}
                    className="rounded-3xl border bg-card p-5 shadow-card space-y-3"
                  >
                    <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      Create Channel
                    </h2>
                    <input
                      required
                      value={newChannelName}
                      onChange={(e) => setNewChannelName(e.target.value)}
                      placeholder="Channel name (e.g. Engineering Syncs)"
                      className="input-field text-xs"
                    />
                    <textarea
                      value={newChannelDesc}
                      onChange={(e) => setNewChannelDesc(e.target.value)}
                      placeholder="Channel description…"
                      className="input-field text-xs h-16 resize-none"
                    />
                    <div className="flex items-center gap-2">
                      <select
                        value={newChannelVisibility}
                        onChange={(e) =>
                          setNewChannelVisibility(
                            e.target.value as "public" | "internal" | "private",
                          )
                        }
                        className="input-field text-xs py-1.5 flex-1"
                      >
                        <option value="public">Public</option>
                        <option value="internal">Internal (Workspace)</option>
                        <option value="private">Private (Owner/Admin)</option>
                      </select>
                      <button type="submit" className="btn btn-primary text-xs font-bold">
                        <Plus className="h-3.5 w-3.5" /> Create
                      </button>
                    </div>
                  </form>
                )}

                <div className="space-y-2.5">
                  {channels
                    .filter((c) => c.channel_name.toLowerCase().includes(search.toLowerCase()))
                    .map((ch) => {
                      const count = videos.filter((v) =>
                        (v.channelIds || []).includes(ch.channel_id),
                      ).length;
                      const isOwnerOrAdmin = user?.role === "admin" || ch.owner_id === user?.id;
                      return (
                        <div
                          key={ch.channel_id}
                          onClick={() => setSelectedChannelId(ch.channel_id)}
                          className={`cursor-pointer rounded-2xl border p-4 shadow-card transition ${
                            selectedChannelId === ch.channel_id
                              ? "border-primary bg-primary/5"
                              : "bg-card hover:border-primary/40"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="text-sm font-bold text-foreground">{ch.channel_name}</p>
                              <p className="text-xs text-muted-foreground mt-0.5">
                                {ch.description || "No description"}
                              </p>
                            </div>
                            {isOwnerOrAdmin && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDeleteChannel(ch.channel_id, ch.channel_name);
                                }}
                                className="btn btn-ghost p-1 text-destructive"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                          <div className="flex items-center gap-3 mt-2 text-[11px] text-muted-foreground">
                            <span className="inline-flex items-center gap-1 capitalize font-semibold">
                              {ch.visibility === "private" ? (
                                <Lock className="h-3 w-3" />
                              ) : ch.visibility === "internal" ? (
                                <Building2 className="h-3 w-3" />
                              ) : (
                                <Globe className="h-3 w-3" />
                              )}
                              {ch.visibility}
                            </span>
                            <span>•</span>
                            <span>{count} video(s)</span>
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>

              <div className="lg:col-span-7 rounded-3xl border bg-card p-6 shadow-card space-y-4">
                {selectedChannel ? (
                  <>
                    <div className="border-b pb-3">
                      <h3 className="text-lg font-bold text-foreground">
                        {selectedChannel.channel_name}
                      </h3>
                      <p className="text-xs text-muted-foreground">
                        {selectedChannel.description || "Channel video feed & membership"}
                      </p>
                    </div>
                    <div className="divide-y">
                      {videos.map((v) => {
                        const inChannel = (v.channelIds || []).includes(selectedChannel.channel_id);
                        const canManage =
                          user?.role === "admin" ||
                          selectedChannel.owner_id === user?.id ||
                          v.ownerId === user?.id;
                        return (
                          <div key={v.id} className="flex items-center justify-between py-2.5">
                            <Link
                              to="/videos/$videoId"
                              params={{ videoId: v.id }}
                              className="text-xs font-semibold hover:text-primary truncate pr-3"
                            >
                              {v.title}
                            </Link>
                            {canManage && (
                              <button
                                type="button"
                                onClick={() => toggleVideoInChannel(v, selectedChannel.channel_id)}
                                className={`btn py-1 px-2.5 text-[11px] ${
                                  inChannel ? "btn-primary" : "btn-outline"
                                }`}
                              >
                                {inChannel ? "In Channel" : "Add to Channel"}
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </>
                ) : (
                  <p className="text-xs text-muted-foreground text-center py-16">
                    Select a channel on the left to view or manage its videos.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* TAB 3: GROUPS */}
          {activeTab === "groups" && (
            <div className="grid gap-6 lg:grid-cols-12">
              <div className="lg:col-span-5 space-y-4">
                {canCreate && (
                  <form
                    onSubmit={handleCreateGroup}
                    className="rounded-3xl border bg-card p-5 shadow-card space-y-3"
                  >
                    <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                      Create Video Group
                    </h2>
                    <input
                      required
                      value={newGroupName}
                      onChange={(e) => setNewGroupName(e.target.value)}
                      placeholder="Group name (e.g. Onboarding Series)"
                      className="input-field text-xs"
                    />
                    <textarea
                      value={newGroupDesc}
                      onChange={(e) => setNewGroupDesc(e.target.value)}
                      placeholder="Group description…"
                      className="input-field text-xs h-16 resize-none"
                    />
                    <button type="submit" className="btn btn-primary w-full text-xs font-bold">
                      <Plus className="h-3.5 w-3.5" /> Create Group
                    </button>
                  </form>
                )}

                <div className="space-y-2.5">
                  {groups
                    .filter((g) => g.group_name.toLowerCase().includes(search.toLowerCase()))
                    .map((g) => {
                      const isOwnerOrAdmin = user?.role === "admin" || g.owner_id === user?.id;
                      return (
                        <div
                          key={g.group_id}
                          onClick={() => setSelectedGroupId(g.group_id)}
                          className={`cursor-pointer rounded-2xl border p-4 shadow-card transition ${
                            selectedGroupId === g.group_id
                              ? "border-primary bg-primary/5"
                              : "bg-card hover:border-primary/40"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="text-sm font-bold text-foreground">{g.group_name}</p>
                              <p className="text-xs text-muted-foreground mt-0.5">
                                {g.description || "Related video group"}
                              </p>
                            </div>
                            {isOwnerOrAdmin && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDeleteGroup(g.group_id, g.group_name);
                                }}
                                className="btn btn-ghost p-1 text-destructive"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      );
                    })}
                </div>
              </div>

              <div className="lg:col-span-7 rounded-3xl border bg-card p-6 shadow-card space-y-4">
                {selectedGroup ? (
                  <>
                    <div className="border-b pb-3">
                      <h3 className="text-lg font-bold text-foreground">
                        {selectedGroup.group_name}
                      </h3>
                      <p className="text-xs text-muted-foreground">{selectedGroup.description}</p>
                    </div>
                    <div className="divide-y">
                      {videos.map((v) => {
                        const inGroup = (v.groupIds || []).includes(selectedGroup.group_id);
                        const canManage =
                          user?.role === "admin" ||
                          selectedGroup.owner_id === user?.id ||
                          v.ownerId === user?.id;
                        return (
                          <div key={v.id} className="flex items-center justify-between py-2.5">
                            <Link
                              to="/videos/$videoId"
                              params={{ videoId: v.id }}
                              className="text-xs font-semibold hover:text-primary truncate pr-3"
                            >
                              {v.title}
                            </Link>
                            {canManage && (
                              <button
                                type="button"
                                onClick={() => toggleVideoInGroup(v, selectedGroup.group_id)}
                                className={`btn py-1 px-2.5 text-[11px] ${
                                  inGroup ? "btn-primary" : "btn-outline"
                                }`}
                              >
                                {inGroup ? "Remove" : "Add Video"}
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </>
                ) : (
                  <p className="text-xs text-muted-foreground text-center py-16">
                    Select a group to add or remove related videos.
                  </p>
                )}
              </div>
            </div>
          )}

          {/* TAB 4: CATEGORIES */}
          {activeTab === "categories" && (
            <div className="space-y-5">
              {canCreate && (
                <form
                  onSubmit={handleCreateCategory}
                  className="rounded-3xl border bg-card p-5 shadow-card grid gap-3 sm:grid-cols-3 items-end"
                >
                  <label className="block space-y-1 text-xs font-semibold">
                    <span>Category Name *</span>
                    <input
                      required
                      value={newCategoryName}
                      onChange={(e) => setNewCategoryName(e.target.value)}
                      placeholder="e.g. Architecture Reviews"
                      className="input-field text-xs"
                    />
                  </label>
                  <label className="block space-y-1 text-xs font-semibold">
                    <span>Description</span>
                    <input
                      value={newCategoryDesc}
                      onChange={(e) => setNewCategoryDesc(e.target.value)}
                      placeholder="Optional description…"
                      className="input-field text-xs"
                    />
                  </label>
                  <button type="submit" className="btn btn-primary text-xs font-bold">
                    <Plus className="h-3.5 w-3.5" /> Add Category
                  </button>
                </form>
              )}

              {/* Category List */}
              {categories.length > 0 && (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {categories.map((cat) => (
                    <div
                      key={cat.category_id}
                      className="rounded-2xl border bg-card p-4 shadow-card space-y-2"
                    >
                      {editingCategoryId === cat.category_id ? (
                        <div className="space-y-2">
                          <input
                            value={editCategoryName}
                            onChange={(e) => setEditCategoryName(e.target.value)}
                            className="input-field text-xs py-1"
                          />
                          <input
                            value={editCategoryDesc}
                            onChange={(e) => setEditCategoryDesc(e.target.value)}
                            className="input-field text-xs py-1"
                          />
                          <div className="flex gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleSaveCategory(cat.category_id)}
                              className="btn btn-primary py-1 px-2.5 text-xs"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingCategoryId(null)}
                              className="btn btn-ghost py-1 px-2.5 text-xs"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-sm font-bold text-foreground">{cat.category_name}</p>
                            <p className="text-xs text-muted-foreground">
                              {cat.description || "Custom category"}
                            </p>
                          </div>
                          {(user?.role === "admin" || user?.role === "moderator") && (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => {
                                  setEditingCategoryId(cat.category_id);
                                  setEditCategoryName(cat.category_name);
                                  setEditCategoryDesc(cat.description || "");
                                }}
                                className="btn btn-ghost p-1"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  handleDeleteCategory(cat.category_id, cat.category_name)
                                }
                                className="btn btn-ghost p-1 text-destructive"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Filter & Assign Videos to Categories */}
              <div className="rounded-3xl border bg-card p-5 shadow-card space-y-4">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedCategoryFilter("all")}
                    className={`rounded-full px-3 py-1 text-xs font-semibold border ${
                      selectedCategoryFilter === "all"
                        ? "bg-primary text-primary-foreground border-primary"
                        : "hover:bg-muted"
                    }`}
                  >
                    All Categories
                  </button>
                  {allCategoryNames.map((catName) => (
                    <button
                      key={catName}
                      type="button"
                      onClick={() => setSelectedCategoryFilter(catName)}
                      className={`rounded-full px-3 py-1 text-xs font-semibold border ${
                        selectedCategoryFilter === catName
                          ? "bg-primary text-primary-foreground border-primary"
                          : "hover:bg-muted"
                      }`}
                    >
                      {catName}
                    </button>
                  ))}
                </div>

                <div className="divide-y">
                  {videos
                    .filter(
                      (v) =>
                        (selectedCategoryFilter === "all" ||
                          (v.category || "General") === selectedCategoryFilter) &&
                        v.title.toLowerCase().includes(search.toLowerCase()),
                    )
                    .map((v) => (
                      <div key={v.id} className="flex items-center justify-between py-2.5 gap-3">
                        <Link
                          to="/videos/$videoId"
                          params={{ videoId: v.id }}
                          className="text-xs font-semibold hover:text-primary truncate"
                        >
                          {v.title}
                        </Link>
                        {(user?.role === "admin" || v.ownerId === user?.id) && (
                          <select
                            value={v.category || "General"}
                            onChange={(e) => updateVideo(v.id, { category: e.target.value })}
                            className="input-field py-1 text-xs w-48"
                          >
                            {allCategoryNames.map((c) => (
                              <option key={c} value={c}>
                                {c}
                              </option>
                            ))}
                          </select>
                        )}
                      </div>
                    ))}
                </div>
              </div>
            </div>
          )}

          {/* TAB 5: TAGS */}
          {activeTab === "tags" && (
            <div className="space-y-5">
              {canCreate && (
                <form
                  onSubmit={handleCreateTag}
                  className="rounded-3xl border bg-card p-5 shadow-card flex flex-wrap items-center gap-3"
                >
                  <input
                    required
                    value={newTagName}
                    onChange={(e) => setNewTagName(e.target.value)}
                    placeholder="Create global tag (e.g. Q4-Launch)…"
                    className="input-field text-xs flex-1 min-w-[200px]"
                  />
                  <button type="submit" className="btn btn-primary text-xs font-bold">
                    <Plus className="h-3.5 w-3.5" /> Create Tag
                  </button>
                </form>
              )}

              {/* Tag Filter Pills */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedTagFilter("all")}
                  className={`rounded-full px-3 py-1 text-xs font-semibold border ${
                    selectedTagFilter === "all"
                      ? "bg-primary text-primary-foreground border-primary"
                      : "hover:bg-muted"
                  }`}
                >
                  All Tags
                </button>
                {allTagNames.map((tagName) => {
                  const row = tags.find((t) => t.tag_name === tagName);
                  return (
                    <span
                      key={tagName}
                      className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-semibold border ${
                        selectedTagFilter === tagName
                          ? "bg-primary text-primary-foreground border-primary"
                          : "bg-card"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedTagFilter(tagName)}
                        className="hover:underline"
                      >
                        #{tagName}
                      </button>
                      {row && user?.role === "admin" && (
                        <button
                          type="button"
                          onClick={() => handleDeleteTag(row.tag_id)}
                          className="ml-1 opacity-70 hover:opacity-100"
                          title="Delete tag"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      )}
                    </span>
                  );
                })}
              </div>

              {/* Video Tag Editor */}
              <div className="rounded-3xl border bg-card p-5 shadow-card divide-y">
                {videos
                  .filter(
                    (v) =>
                      (selectedTagFilter === "all" || (v.tags || []).includes(selectedTagFilter)) &&
                      (v.title.toLowerCase().includes(search.toLowerCase()) ||
                        (v.tags || []).some((t) => t.toLowerCase().includes(search.toLowerCase()))),
                  )
                  .map((v) => {
                    const canEdit = user?.role === "admin" || v.ownerId === user?.id;
                    return (
                      <div
                        key={v.id}
                        className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                      >
                        <div className="space-y-1.5">
                          <Link
                            to="/videos/$videoId"
                            params={{ videoId: v.id }}
                            className="text-xs font-bold hover:text-primary flex items-center gap-1.5"
                          >
                            <span>{v.title}</span>
                            <ArrowRight className="h-3 w-3" />
                          </Link>
                          <div className="flex flex-wrap gap-1.5">
                            {(v.tags || []).map((t) => (
                              <span
                                key={t}
                                className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-semibold text-primary"
                              >
                                #{t}
                                {canEdit && (
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveVideoTag(v, t)}
                                    className="hover:text-destructive"
                                  >
                                    <X className="h-3 w-3" />
                                  </button>
                                )}
                              </span>
                            ))}
                          </div>
                        </div>

                        {canEdit && (
                          <div className="flex items-center gap-1.5 shrink-0">
                            <input
                              value={tagDraftByVideo[v.id] || ""}
                              onChange={(e) =>
                                setTagDraftByVideo((prev) => ({
                                  ...prev,
                                  [v.id]: e.target.value,
                                }))
                              }
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  e.preventDefault();
                                  handleAddVideoTag(v);
                                }
                              }}
                              placeholder="Add tag…"
                              className="input-field py-1 text-xs w-32"
                            />
                            <button
                              type="button"
                              onClick={() => handleAddVideoTag(v)}
                              className="btn btn-outline py-1 px-2.5 text-xs"
                            >
                              Add
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
