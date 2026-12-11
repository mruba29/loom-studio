import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import {
  Users,
  UserPlus,
  Search,
  Shield,
  Trash2,
  Ban,
  CheckCircle,
  MoreVertical,
  Mail,
  UserCheck,
} from "lucide-react";
import { useVideos } from "@/lib/video-store";
import type { UserRole, UserManagementItem } from "@/lib/videos";

export const Route = createFileRoute("/_shell/admin/users")({
  head: () => ({
    meta: [
      { title: "User Management — TRUSTGRID" },
      {
        name: "description",
        content: "Manage workspace members, roles, permissions, and account statuses.",
      },
    ],
  }),
  component: UserManagementPage,
});

function UserManagementPage() {
  const { user, usersList, updateUserRole, toggleUserStatus, addUser } = useVideos();
  const isAuthorized =
    user?.role === "super_admin" || user?.userCategory === "super_admin" || user?.role === "admin";
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  const [inviteModalOpen, setInviteModalOpen] = useState(false);
  const [inviteName, setInviteName] = useState("");
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState<UserRole>("creator");

  const filtered = usersList.filter((u) => {
    const matchesSearch =
      u.name.toLowerCase().includes(search.toLowerCase()) ||
      u.email.toLowerCase().includes(search.toLowerCase());
    const matchesRole = roleFilter === "all" || u.role === roleFilter;
    const matchesStatus = statusFilter === "all" || u.status === statusFilter;
    return matchesSearch && matchesRole && matchesStatus;
  });

  const handleInvite = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inviteEmail.trim() || !inviteName.trim()) return;
    addUser({
      name: inviteName.trim(),
      email: inviteEmail.trim(),
      role: inviteRole,
    });
    setInviteName("");
    setInviteEmail("");
    setInviteModalOpen(false);
  };

  const roleBadge = (role: UserRole) => {
    const map = {
      admin: "bg-purple-500/10 text-purple-700 border-purple-200",
      creator: "bg-blue-500/10 text-blue-700 border-blue-200",
      moderator: "bg-amber-500/10 text-amber-700 border-amber-200",
      viewer: "bg-emerald-500/10 text-emerald-700 border-emerald-200",
    };
    if (!isAuthorized) {
      return (
        <div className="rounded-3xl border bg-card p-8 text-center shadow-card space-y-2">
          <Shield className="mx-auto h-8 w-8 text-destructive" />
          <h2 className="text-lg font-black text-foreground">Access Denied — Super Admin Only</h2>
          <p className="text-xs text-muted-foreground">
            Student accounts cannot access Super Admin user management.
          </p>
        </div>
      );
    }

    if (!isAuthorized) {
    return (
      <div className="rounded-3xl border bg-card p-8 text-center shadow-card space-y-2">
        <Shield className="mx-auto h-8 w-8 text-destructive" />
        <h2 className="text-lg font-black text-foreground">Access Denied — Super Admin Only</h2>
        <p className="text-xs text-muted-foreground">
          Student accounts cannot access Super Admin user management.
        </p>
      </div>
    );
  }

  return (
      <span className={`rounded-md px-2 py-0.5 text-xs font-bold uppercase border ${map[role]}`}>
        {role}
      </span>
    );
  };

  const statusBadge = (status: UserManagementItem["status"]) => {
    switch (status) {
      case "active":
        if (!isAuthorized) {
          return (
            <div className="rounded-3xl border bg-card p-8 text-center shadow-card space-y-2">
              <Shield className="mx-auto h-8 w-8 text-destructive" />
              <h2 className="text-lg font-black text-foreground">
                Access Denied — Super Admin Only
              </h2>
              <p className="text-xs text-muted-foreground">
                Student accounts cannot access Super Admin user management.
              </p>
            </div>
          );
        }

        if (!isAuthorized) {
    return (
      <div className="rounded-3xl border bg-card p-8 text-center shadow-card space-y-2">
        <Shield className="mx-auto h-8 w-8 text-destructive" />
        <h2 className="text-lg font-black text-foreground">Access Denied — Super Admin Only</h2>
        <p className="text-xs text-muted-foreground">
          Student accounts cannot access Super Admin user management.
        </p>
      </div>
    );
  }

  return (
          <span className="inline-flex items-center gap-1 text-emerald-600 font-semibold">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" /> Active
          </span>
        );
      case "suspended":
        if (!isAuthorized) {
          return (
            <div className="rounded-3xl border bg-card p-8 text-center shadow-card space-y-2">
              <Shield className="mx-auto h-8 w-8 text-destructive" />
              <h2 className="text-lg font-black text-foreground">
                Access Denied — Super Admin Only
              </h2>
              <p className="text-xs text-muted-foreground">
                Student accounts cannot access Super Admin user management.
              </p>
            </div>
          );
        }

        if (!isAuthorized) {
    return (
      <div className="rounded-3xl border bg-card p-8 text-center shadow-card space-y-2">
        <Shield className="mx-auto h-8 w-8 text-destructive" />
        <h2 className="text-lg font-black text-foreground">Access Denied — Super Admin Only</h2>
        <p className="text-xs text-muted-foreground">
          Student accounts cannot access Super Admin user management.
        </p>
      </div>
    );
  }

  return (
          <span className="inline-flex items-center gap-1 text-red-600 font-semibold">
            <span className="h-1.5 w-1.5 rounded-full bg-red-500" /> Suspended
          </span>
        );
      default:
        if (!isAuthorized) {
          return (
            <div className="rounded-3xl border bg-card p-8 text-center shadow-card space-y-2">
              <Shield className="mx-auto h-8 w-8 text-destructive" />
              <h2 className="text-lg font-black text-foreground">
                Access Denied — Super Admin Only
              </h2>
              <p className="text-xs text-muted-foreground">
                Student accounts cannot access Super Admin user management.
              </p>
            </div>
          );
        }

        if (!isAuthorized) {
    return (
      <div className="rounded-3xl border bg-card p-8 text-center shadow-card space-y-2">
        <Shield className="mx-auto h-8 w-8 text-destructive" />
        <h2 className="text-lg font-black text-foreground">Access Denied — Super Admin Only</h2>
        <p className="text-xs text-muted-foreground">
          Student accounts cannot access Super Admin user management.
        </p>
      </div>
    );
  }

  return (
          <span className="inline-flex items-center gap-1 text-amber-600 font-semibold">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-500" /> Pending
          </span>
        );
    }
  };

  if (!isAuthorized) {
    return (
      <div className="rounded-3xl border bg-card p-8 text-center shadow-card space-y-2">
        <Shield className="mx-auto h-8 w-8 text-destructive" />
        <h2 className="text-lg font-black text-foreground">Access Denied — Super Admin Only</h2>
        <p className="text-xs text-muted-foreground">
          Student accounts cannot access Super Admin user management.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary mb-1">
            <Users className="h-3.5 w-3.5" />
            <span>Workspace Administration</span>
          </div>
          <h1 className="text-2xl font-black text-foreground sm:text-3xl tracking-tight">
            User Management
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Configure member access, assign roles, and review authentication statuses.
          </p>
        </div>

        <button
          onClick={() => setInviteModalOpen(true)}
          className="btn btn-primary self-start sm:self-auto shadow-glow font-bold"
        >
          <UserPlus className="h-4 w-4" /> Invite Member
        </button>
      </div>

      {/* KPI Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="p-4 rounded-2xl border bg-card shadow-card space-y-1">
          <span className="text-xs font-semibold text-muted-foreground">Total Users</span>
          <p className="text-2xl font-black text-foreground">{usersList.length}</p>
        </div>
        <div className="p-4 rounded-2xl border bg-card shadow-card space-y-1">
          <span className="text-xs font-semibold text-muted-foreground">Creators</span>
          <p className="text-2xl font-black text-blue-600">
            {usersList.filter((u) => u.role === "creator").length}
          </p>
        </div>
        <div className="p-4 rounded-2xl border bg-card shadow-card space-y-1">
          <span className="text-xs font-semibold text-muted-foreground">Admins</span>
          <p className="text-2xl font-black text-purple-600">
            {usersList.filter((u) => u.role === "admin").length}
          </p>
        </div>
        <div className="p-4 rounded-2xl border bg-card shadow-card space-y-1">
          <span className="text-xs font-semibold text-muted-foreground">Suspended</span>
          <p className="text-2xl font-black text-red-600">
            {usersList.filter((u) => u.status === "suspended").length}
          </p>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1 sm:max-w-xs">
          <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            placeholder="Search by name or email…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="input-field pl-8 py-1.5 text-xs"
          />
        </div>

        <div className="flex items-center gap-2">
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="input-field text-xs py-1.5 sm:w-36"
          >
            <option value="all">All Roles</option>
            <option value="admin">Admin</option>
            <option value="creator">Creator</option>
            <option value="moderator">Moderator</option>
            <option value="viewer">Viewer</option>
          </select>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="input-field text-xs py-1.5 sm:w-36"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="suspended">Suspended</option>
            <option value="pending">Pending</option>
          </select>
        </div>
      </div>

      {/* Users Data Table */}
      <div className="rounded-3xl border bg-card overflow-hidden shadow-card">
        <table className="w-full text-left text-xs">
          <thead className="border-b bg-muted/40 font-semibold text-muted-foreground">
            <tr>
              <th className="p-3.5">User</th>
              <th className="p-3.5">Role</th>
              <th className="p-3.5">Status</th>
              <th className="p-3.5 hidden md:table-cell">Videos</th>
              <th className="p-3.5 hidden sm:table-cell">Joined</th>
              <th className="p-3.5 hidden lg:table-cell">Last Active</th>
              <th className="p-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {filtered.map((u) => (
              <tr key={u.id} className="hover:bg-muted/30 transition">
                <td className="p-3.5">
                  <div className="flex items-center gap-3">
                    <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-gradient text-xs font-bold text-white shadow-xs">
                      {u.name[0]}
                    </div>
                    <div>
                      <p className="font-bold text-foreground">{u.name}</p>
                      <p className="text-[11px] text-muted-foreground">{u.email}</p>
                    </div>
                  </div>
                </td>
                <td className="p-3.5">{roleBadge(u.role)}</td>
                <td className="p-3.5">{statusBadge(u.status)}</td>
                <td className="p-3.5 hidden md:table-cell font-mono">{u.videosCount}</td>
                <td className="p-3.5 hidden sm:table-cell text-muted-foreground">{u.joinedAt}</td>
                <td className="p-3.5 hidden lg:table-cell text-muted-foreground">{u.lastActive}</td>
                <td className="p-3.5 text-right">
                  <div className="flex items-center justify-end gap-2">
                    <select
                      value={u.role}
                      onChange={(e) => updateUserRole(u.id, e.target.value as UserRole)}
                      className="rounded-lg border bg-background px-2 py-1 text-[11px] font-semibold text-foreground"
                    >
                      <option value="admin">Admin</option>
                      <option value="creator">Creator</option>
                      <option value="moderator">Moderator</option>
                      <option value="viewer">Viewer</option>
                    </select>

                    <button
                      onClick={() => toggleUserStatus(u.id)}
                      className={`btn btn-ghost py-1 px-2 text-xs ${
                        u.status === "active" ? "text-amber-600" : "text-emerald-600"
                      }`}
                      title={u.status === "active" ? "Suspend user" : "Reactivate user"}
                    >
                      {u.status === "active" ? (
                        <Ban className="h-3.5 w-3.5" />
                      ) : (
                        <UserCheck className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Invite Member Modal Dialog */}
      {inviteModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-overlay backdrop-blur-xs"
            onClick={() => setInviteModalOpen(false)}
          />
          <div className="relative w-full max-w-md rounded-3xl border bg-card p-6 shadow-2xl space-y-4 animate-in zoom-in-95 duration-150">
            <h3 className="text-xl font-bold">Invite New Workspace Member</h3>
            <p className="text-xs text-muted-foreground">
              An invitation email will be dispatched with instructions to join your workspace.
            </p>

            <form onSubmit={handleInvite} className="space-y-4 pt-2">
              <label className="block space-y-1 text-xs font-semibold">
                <span>Full Name</span>
                <input
                  required
                  placeholder="e.g. Rachel Adams"
                  value={inviteName}
                  onChange={(e) => setInviteName(e.target.value)}
                  className="input-field text-xs"
                />
              </label>

              <label className="block space-y-1 text-xs font-semibold">
                <span>Work Email</span>
                <input
                  required
                  type="email"
                  placeholder="rachel@company.com"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                  className="input-field text-xs"
                />
              </label>

              <label className="block space-y-1 text-xs font-semibold">
                <span>Assigned Role</span>
                <select
                  value={inviteRole}
                  onChange={(e) => setInviteRole(e.target.value as UserRole)}
                  className="input-field text-xs py-2"
                >
                  <option value="creator">Creator (Record & Publish)</option>
                  <option value="viewer">Viewer (Read-only)</option>
                  <option value="moderator">Moderator (Review & Enforce)</option>
                  <option value="admin">Admin (Full Access)</option>
                </select>
              </label>

              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setInviteModalOpen(false)}
                  className="btn btn-outline text-xs"
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary text-xs font-bold shadow-glow">
                  Send Invitation
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
