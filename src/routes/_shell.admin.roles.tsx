import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { KeyRound, Shield, Check, X, Plus, Info, Users, Video, Lock, Sparkles } from "lucide-react";
import { useVideos } from "@/lib/video-store";
import type { UserRole } from "@/lib/videos";

export const Route = createFileRoute("/_shell/admin/roles")({
  head: () => ({
    meta: [
      { title: "Roles & Permissions — Loom Studio" },
      {
        name: "description",
        content: "Configure Role-Based Access Control (RBAC) and feature capabilities.",
      },
    ],
  }),
  component: RolesPermissionsPage,
});

function RolesPermissionsPage() {
  const { permissions, togglePermission } = useVideos();
  const [selectedRole, setSelectedRole] = useState<UserRole>("admin");
  const [createRoleModalOpen, setCreateRoleModalOpen] = useState(false);
  const [customRoleName, setCustomRoleName] = useState("");

  const roleDescriptions: Record<UserRole, { title: string; desc: string; usersCount: number }> = {
    admin: {
      title: "Workspace Administrator",
      desc: "Full superuser access across all modules: user management, video directory, queue moderation, and security audit logs.",
      usersCount: 2,
    },
    creator: {
      title: "Content Creator",
      desc: "Standard production tier. Can record in studio, upload, edit own videos, and collaborate with comments.",
      usersCount: 14,
    },
    moderator: {
      title: "Safety & Compliance Moderator",
      desc: "Review reported videos, issue takedowns, inspect flagged transcripts, and view audit trails.",
      usersCount: 3,
    },
    viewer: {
      title: "Read-Only Viewer",
      desc: "Can watch public videos, leave timestamped comments and emoji reactions. Cannot record or modify settings.",
      usersCount: 28,
    },
  };

  const categories = [
    "Videos",
    "Recording Studio",
    "Collaboration & Portal",
    "Moderation & System",
  ] as const;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary mb-1">
            <KeyRound className="h-3.5 w-3.5" />
            <span>Access Control & Security</span>
          </div>
          <h1 className="text-2xl font-black text-foreground sm:text-3xl tracking-tight">
            Roles and Permissions
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Configure enterprise Role-Based Access Control (RBAC) rules across platform modules.
          </p>
        </div>

        <button
          onClick={() => setCreateRoleModalOpen(true)}
          className="btn btn-outline self-start sm:self-auto font-bold"
        >
          <Plus className="h-4 w-4" /> Create Custom Role
        </button>
      </div>

      {/* Role Selection Tabs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {(["admin", "creator", "moderator", "viewer"] as UserRole[]).map((r) => (
          <button
            key={r}
            onClick={() => setSelectedRole(r)}
            className={`p-4 rounded-2xl border text-left transition ${
              selectedRole === r
                ? "bg-accent border-primary ring-2 ring-primary/20 shadow-xs"
                : "bg-card hover:bg-muted/40"
            }`}
          >
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                {r}
              </span>
              <Shield
                className={`h-4 w-4 ${selectedRole === r ? "text-primary" : "text-muted-foreground"}`}
              />
            </div>
            <p className="font-bold text-sm text-foreground">{roleDescriptions[r].title}</p>
            <p className="text-[11px] text-muted-foreground mt-1">
              {roleDescriptions[r].usersCount} active members
            </p>
          </button>
        ))}
      </div>

      {/* Selected Role Summary Banner */}
      <div className="rounded-2xl border bg-card/60 p-4 shadow-card flex items-start gap-3">
        <Info className="h-5 w-5 text-primary shrink-0 mt-0.5" />
        <div className="text-xs leading-relaxed">
          <span className="font-bold text-foreground">
            {roleDescriptions[selectedRole].title}:{" "}
          </span>
          <span className="text-muted-foreground">{roleDescriptions[selectedRole].desc}</span>
        </div>
      </div>

      {/* Permissions Matrix */}
      <div className="rounded-3xl border bg-card overflow-hidden shadow-card">
        <div className="p-4 border-b bg-muted/30 flex items-center justify-between">
          <h3 className="font-bold text-sm text-foreground">
            Complete Capabilities & Permissions Matrix
          </h3>
          <span className="text-xs text-muted-foreground">
            Click checkboxes to toggle capabilities (interactive preview)
          </span>
        </div>

        <div className="divide-y">
          {categories.map((cat) => {
            const catPerms = permissions.filter((p) => p.category === cat);
            return (
              <div key={cat} className="space-y-1">
                <div className="bg-muted/50 px-4 py-2 text-xs font-bold uppercase tracking-wider text-muted-foreground">
                  {cat}
                </div>
                <table className="w-full text-left text-xs">
                  <tbody className="divide-y">
                    {catPerms.map((p) => (
                      <tr key={p.id} className="hover:bg-muted/20 transition">
                        <td className="p-3.5 w-1/3">
                          <p className="font-bold text-foreground">{p.name}</p>
                          <p className="text-[11px] text-muted-foreground">{p.description}</p>
                        </td>
                        {(["admin", "creator", "moderator", "viewer"] as UserRole[]).map((r) => (
                          <td key={r} className="p-3.5 text-center w-1/6">
                            <button
                              type="button"
                              onClick={() => togglePermission(p.id, r)}
                              className={`grid h-7 w-7 place-items-center rounded-lg mx-auto transition ${
                                p[r]
                                  ? "bg-emerald-500/10 text-emerald-600 border border-emerald-300 hover:bg-emerald-500/20"
                                  : "bg-muted text-muted-foreground border hover:bg-muted/80"
                              }`}
                              title={`Toggle ${p.name} for ${r}`}
                            >
                              {p[r] ? <Check className="h-4 w-4" /> : <X className="h-3 w-3" />}
                            </button>
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          })}
        </div>
      </div>

      {/* Create Custom Role Dialog */}
      {createRoleModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-overlay backdrop-blur-xs"
            onClick={() => setCreateRoleModalOpen(false)}
          />
          <div className="relative w-full max-w-md rounded-3xl border bg-card p-6 shadow-2xl space-y-4 animate-in zoom-in-95 duration-150">
            <h3 className="text-xl font-bold">Create Custom Role</h3>
            <p className="text-xs text-muted-foreground">
              Define a tailored set of permissions for specialized teams (e.g., External
              Contractors).
            </p>

            <div className="space-y-4 pt-2">
              <label className="block space-y-1 text-xs font-semibold">
                <span>Role Name</span>
                <input
                  required
                  placeholder="e.g. Contractor Creator"
                  value={customRoleName}
                  onChange={(e) => setCustomRoleName(e.target.value)}
                  className="input-field text-xs"
                />
              </label>

              <label className="block space-y-1 text-xs font-semibold">
                <span>Base Template</span>
                <select className="input-field text-xs py-2">
                  <option>Clone from Creator</option>
                  <option>Clone from Viewer</option>
                  <option>Clone from Moderator</option>
                </select>
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-3">
              <button
                type="button"
                onClick={() => setCreateRoleModalOpen(false)}
                className="btn btn-outline text-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  alert(`Role "${customRoleName || "Custom Role"}" created in prototype.`);
                  setCreateRoleModalOpen(false);
                  setCustomRoleName("");
                }}
                className="btn btn-primary text-xs font-bold shadow-glow"
              >
                Create Role
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
