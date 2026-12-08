import { createFileRoute, Link } from "@tanstack/react-router";
import { useCallback, useEffect, useState } from "react";
import {
  Building2,
  GraduationCap,
  Landmark,
  Briefcase,
  UserPlus,
  Shield,
  BarChart3,
  KeyRound,
  Activity,
  Users,
  CheckCircle2,
  AlertCircle,
  Sparkles,
  Circle,
  Video,
  CreditCard,
  Lock,
  Database,
  RefreshCw,
} from "lucide-react";
import { useVideos } from "@/lib/video-store";
import { formatFileSize, type OrganizationType } from "@/lib/videos";

export const Route = createFileRoute("/_shell/enterprise")({
  head: () => ({
    meta: [
      { title: "Enterprise & Multi-User Hub — TRUSTGRID" },
      {
        name: "description",
        content:
          "Manage organizations, subscriptions, employee/student enrollment, access permissions, and scoped analytics.",
      },
    ],
  }),
  component: EnterpriseHubPage,
});

type OrgItem = {
  id: string;
  name: string;
  type: OrganizationType;
  domain: string;
  industry: string;
  plan: "free" | "pro" | "enterprise" | "campus";
  subscriptionStatus: "active" | "trial" | "past_due" | "suspended";
  seatLimit: number;
  storageLimitGb: number;
  memberCount: number;
  pendingInvites: number;
  videoCount: number;
  storageUsedBytes: number;
};

type MemberItem = {
  id: string;
  name: string;
  email: string;
  phone: string;
  organization: string;
  organizationId?: string;
  designation: string;
  role: string;
  userCategory: string;
  accountStatus: "active" | "suspended";
};

type ActivityItem = {
  id: string;
  actorName: string;
  actorEmail: string;
  action: string;
  entityType: string;
  details: string;
  timestamp: string;
};

type PermissionRule = {
  key: string;
  label: string;
  description: string;
  super_admin: boolean;
  org_admin: boolean;
  creator: boolean;
  moderator: boolean;
  viewer: boolean;
  direct_user: boolean;
};

type ScopedAnalytics = {
  scope: "platform" | "organization" | "direct_personal";
  totalOrganizations: number;
  activeSubscriptions: number;
  totalMembers: number;
  directUsersCount: number;
  totalVideos: number;
  totalViews: number;
  totalStorageBytes: number;
  recentActivityCount: number;
  organizationBreakdown: Array<{
    id: string;
    name: string;
    type: OrganizationType;
    plan: string;
    subscriptionStatus: string;
    memberCount: number;
    seatLimit: number;
    videoCount: number;
    storageUsedBytes: number;
  }>;
};

const ORG_TYPE_ICONS: Record<OrganizationType, typeof Building2> = {
  company: Building2,
  college: GraduationCap,
  university: Landmark,
  firm: Briefcase,
};

function EnterpriseHubPage() {
  const { user, videos } = useVideos();
  const isSuper =
    user?.role === "super_admin" ||
    user?.userCategory === "super_admin" ||
    (user?.role === "admin" && !user?.organizationId && user?.userCategory !== "organization");
  const isOrg = user?.userCategory === "organization" && Boolean(user?.organizationId);
  const isOrgAdminUser = isOrg && (user?.role === "org_admin" || user?.role === "admin");

  const [tab, setTab] = useState<
    "orgs" | "members" | "users" | "analytics" | "permissions" | "activity" | "database"
  >(isSuper ? "orgs" : isOrg ? "members" : "analytics");
  const [supabaseStatus, setSupabaseStatus] = useState<{
    configured: boolean;
    connected: boolean;
    urlMasked: string | null;
    storageBucket: string;
    requiredTablesCount: number;
    verifiedTablesCount: number;
    error?: string;
  } | null>(null);
  const [migrationReports, setMigrationReports] = useState<
    Array<{
      id: string;
      status: string;
      dryRun: boolean;
      startedAt: string;
      message: string;
      totals: {
        read: number;
        valid: number;
        inserted: number;
        updated: number;
        skippedDuplicates: number;
        failed: number;
      };
    }>
  >([]);
  const [runningMigration, setRunningMigration] = useState(false);

  const [orgs, setOrgs] = useState<OrgItem[]>([]);
  const [selectedOrgId, setSelectedOrgId] = useState<string>("");
  const [members, setMembers] = useState<MemberItem[]>([]);
  const [platformUsers, setPlatformUsers] = useState<MemberItem[]>([]);
  const [analytics, setAnalytics] = useState<ScopedAnalytics | null>(null);
  const [logs, setLogs] = useState<ActivityItem[]>([]);
  const [permissions, setPermissions] = useState<PermissionRule[]>([]);
  const [notice, setNotice] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Register Org form (Super Admin)
  const [orgName, setOrgName] = useState("");
  const [orgType, setOrgType] = useState<OrganizationType>("company");
  const [orgDomain, setOrgDomain] = useState("");
  const [orgPlan, setOrgPlan] = useState<"free" | "pro" | "enterprise" | "campus">("pro");
  const [orgSeats, setOrgSeats] = useState(50);
  const [adminName, setAdminName] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [adminPassword, setAdminPassword] = useState("");

  // Enroll Member form
  const [enrollName, setEnrollName] = useState("");
  const [enrollEmail, setEnrollEmail] = useState("");
  const [enrollDesignation, setEnrollDesignation] = useState("Employee");
  const [enrollRole, setEnrollRole] = useState<"creator" | "moderator" | "viewer" | "org_admin">(
    "creator",
  );
  const [enrollPassword, setEnrollPassword] = useState("");

  // Edit Own Org Profile form
  const [editOrgName, setEditOrgName] = useState("");
  const [editOrgDomain, setEditOrgDomain] = useState("");

  const headersWithUser = useCallback(
    () => ({
      "Content-Type": "application/json",
      ...(user?.id ? { "x-user-id": user.id } : {}),
    }),
    [user?.id],
  );

  const loadData = useCallback(async () => {
    try {
      const reqHeaders = user?.id ? { "x-user-id": user.id } : undefined;
      const [orgsRes, analyticsRes, logsRes, permRes] = await Promise.all([
        fetch("/api/enterprise/organizations", { credentials: "include", headers: reqHeaders }),
        fetch("/api/enterprise/analytics", { credentials: "include", headers: reqHeaders }),
        fetch("/api/enterprise/activity-logs", { credentials: "include", headers: reqHeaders }),
        fetch("/api/enterprise/permissions", { credentials: "include", headers: reqHeaders }),
      ]);

      if (orgsRes.ok) {
        const d = (await orgsRes.json()) as { organizations: OrgItem[] };
        setOrgs(d.organizations || []);
        const firstId = user?.organizationId || d.organizations?.[0]?.id || "";
        if (!selectedOrgId && firstId) {
          setSelectedOrgId(firstId);
        }
        const ownOrg = d.organizations?.find((o) => o.id === (user?.organizationId || firstId));
        if (ownOrg) {
          setEditOrgName(ownOrg.name);
          setEditOrgDomain(ownOrg.domain);
        }
      }
      if (analyticsRes.ok) {
        setAnalytics((await analyticsRes.json()) as ScopedAnalytics);
      }
      if (logsRes.ok) {
        const l = (await logsRes.json()) as { logs: ActivityItem[] };
        setLogs(l.logs || []);
      }
      if (permRes.ok) {
        const p = (await permRes.json()) as { permissions: PermissionRule[] };
        setPermissions(p.permissions || []);
      }
      if (isSuper) {
        const [usersRes, supaRes, migRes] = await Promise.all([
          fetch("/api/enterprise/users", { credentials: "include", headers: reqHeaders }),
          fetch("/api/enterprise/supabase/status", { credentials: "include", headers: reqHeaders }),
          fetch("/api/enterprise/migration/reports", {
            credentials: "include",
            headers: reqHeaders,
          }),
        ]);
        if (usersRes.ok) {
          const u = (await usersRes.json()) as { users: MemberItem[] };
          setPlatformUsers(u.users || []);
        }
        if (supaRes.ok) {
          setSupabaseStatus((await supaRes.json()) as typeof supabaseStatus);
        }
        if (migRes.ok) {
          const m = (await migRes.json()) as { reports: typeof migrationReports };
          setMigrationReports(m.reports || []);
        }
      }
    } catch {
      // Ignore transient network errors
    }
  }, [user?.id, user?.organizationId, isSuper, selectedOrgId]);

  const loadOrgMembers = useCallback(
    async (orgId: string) => {
      if (!orgId) return;
      const res = await fetch(`/api/enterprise/organizations/${orgId}/members`, {
        credentials: "include",
        headers: user?.id ? { "x-user-id": user.id } : undefined,
      });
      if (res.ok) {
        const data = (await res.json()) as { members: MemberItem[] };
        setMembers(data.members || []);
      }
    },
    [user?.id],
  );

  useEffect(() => {
    void loadData();
  }, [loadData]);

  useEffect(() => {
    const targetOrg = user?.organizationId || selectedOrgId;
    if (targetOrg) {
      void loadOrgMembers(targetOrg);
    }
  }, [selectedOrgId, user?.organizationId, loadOrgMembers]);

  const handleRegisterOrg = async (e: React.FormEvent) => {
    e.preventDefault();
    setNotice(null);
    const res = await fetch("/api/enterprise/organizations", {
      method: "POST",
      credentials: "include",
      headers: headersWithUser(),
      body: JSON.stringify({
        name: orgName,
        type: orgType,
        domain: orgDomain,
        plan: orgPlan,
        seatLimit: Number(orgSeats),
        ...(adminEmail ? { adminName, adminEmail, adminPassword } : {}),
      }),
    });
    const data = (await res.json()) as { error?: string; organization?: OrgItem };
    if (!res.ok) {
      setNotice({ type: "error", text: data.error || "Failed to register organization." });
      return;
    }
    setOrgName("");
    setOrgDomain("");
    setAdminName("");
    setAdminEmail("");
    setAdminPassword("");
    if (data.organization) setSelectedOrgId(data.organization.id);
    setNotice({
      type: "success",
      text: `Registered ${orgType} "${data.organization?.name}" successfully.`,
    });
    await loadData();
  };

  const handleEnrollMember = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetOrg = user?.organizationId || selectedOrgId;
    if (!targetOrg) return;
    setNotice(null);
    const res = await fetch(`/api/enterprise/organizations/${targetOrg}/enroll`, {
      method: "POST",
      credentials: "include",
      headers: headersWithUser(),
      body: JSON.stringify({
        name: enrollName,
        email: enrollEmail,
        designation: enrollDesignation,
        role: enrollRole,
        ...(enrollPassword ? { password: enrollPassword } : {}),
      }),
    });
    const data = (await res.json()) as { error?: string; mode?: string };
    if (!res.ok) {
      setNotice({ type: "error", text: data.error || "Failed to enroll member." });
      return;
    }
    setEnrollName("");
    setEnrollEmail("");
    setEnrollPassword("");
    setNotice({
      type: "success",
      text:
        data.mode === "created"
          ? "Employee/student account created and enrolled."
          : "Enrollment invitation created with token.",
    });
    await loadOrgMembers(targetOrg);
    await loadData();
  };

  const handleUpdateOrgProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetOrg = user?.organizationId || selectedOrgId;
    if (!targetOrg) return;
    const res = await fetch(`/api/enterprise/organizations/${targetOrg}`, {
      method: "PATCH",
      credentials: "include",
      headers: headersWithUser(),
      body: JSON.stringify({ name: editOrgName, domain: editOrgDomain }),
    });
    if (res.ok) {
      setNotice({ type: "success", text: "Organization profile updated." });
      await loadData();
    }
  };

  const handleTogglePermission = async (
    key: string,
    role: "super_admin" | "org_admin" | "creator" | "moderator" | "viewer" | "direct_user",
    enabled: boolean,
  ) => {
    const res = await fetch("/api/enterprise/permissions", {
      method: "PATCH",
      credentials: "include",
      headers: headersWithUser(),
      body: JSON.stringify({ key, role, enabled }),
    });
    if (res.ok) {
      const data = (await res.json()) as { permissions: PermissionRule[] };
      setPermissions(data.permissions);
    }
  };

  const handleRunMigration = async (dryRun: boolean) => {
    setRunningMigration(true);
    setNotice(null);
    try {
      const res = await fetch("/api/enterprise/migration/sheets-to-supabase", {
        method: "POST",
        credentials: "include",
        headers: headersWithUser(),
        body: JSON.stringify({ dryRun }),
      });
      const data = (await res.json()) as {
        report?: { status: string; message: string };
        error?: string;
      };
      if (!res.ok || !data.report) {
        setNotice({ type: "error", text: data.error || "Migration failed." });
        return;
      }
      setNotice({
        type: data.report.status === "failed" ? "error" : "success",
        text: data.report.message,
      });
      await loadData();
    } finally {
      setRunningMigration(false);
    }
  };

  const activeOrg = orgs.find((o) => o.id === (user?.organizationId || selectedOrgId));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary">
            <Shield className="h-3.5 w-3.5" />
            <span>
              {isSuper
                ? "Super Admin — Platform & Multi-Tenant Governance"
                : isOrg
                  ? `Organization Workspace — ${activeOrg?.name || user?.organization || "Isolated Tenant"}`
                  : "Direct User — Personal Studio & Library"}
            </span>
          </div>
          <h1 className="mt-2 text-2xl font-extrabold tracking-tight sm:text-3xl">
            {isSuper
              ? "Enterprise & Organization Management"
              : isOrg
                ? `${activeOrg?.name || user?.organization} Portal`
                : "Personal Creator Workspace"}
          </h1>
          <p className="text-sm text-muted-foreground">
            {isSuper
              ? "Register companies, colleges, universities, and firms, create organization admins, manage subscriptions, and monitor platform usage."
              : isOrg
                ? "Strict organization-level data isolation enforced. Manage members, enrollment, videos, and team activity."
                : "Independent Direct User workspace for personal recordings, media library, and analytics."}
          </p>
        </div>
      </div>

      {notice && (
        <div
          className={`flex items-center gap-2 rounded-xl border p-3 text-sm font-medium ${
            notice.type === "success"
              ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700"
              : "border-destructive/40 bg-destructive/10 text-destructive"
          }`}
        >
          {notice.type === "success" ? (
            <CheckCircle2 className="h-4 w-4 shrink-0" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{notice.text}</span>
        </div>
      )}

      {/* Summary Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border bg-card p-4 shadow-card">
          <p className="text-xs font-semibold text-muted-foreground">Scope</p>
          <p className="mt-1 text-xl font-bold capitalize">
            {analytics?.scope.replace("_", " ") || (isSuper ? "Platform" : "Personal")}
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            {analytics?.totalOrganizations ?? 0} organization(s) ·{" "}
            {analytics?.activeSubscriptions ?? 0} active plans
          </p>
        </div>
        <div className="rounded-2xl border bg-card p-4 shadow-card">
          <p className="text-xs font-semibold text-muted-foreground">Enrolled Users</p>
          <p className="mt-1 text-xl font-bold">{analytics?.totalMembers ?? 0}</p>
          <p className="text-xs text-muted-foreground mt-1">
            {analytics?.directUsersCount ?? 0} direct creators
          </p>
        </div>
        <div className="rounded-2xl border bg-card p-4 shadow-card">
          <p className="text-xs font-semibold text-muted-foreground">Scoped Videos & Views</p>
          <p className="mt-1 text-xl font-bold">{analytics?.totalVideos ?? videos.length} videos</p>
          <p className="text-xs text-muted-foreground mt-1">
            {analytics?.totalViews ?? 0} total views
          </p>
        </div>
        <div className="rounded-2xl border bg-card p-4 shadow-card">
          <p className="text-xs font-semibold text-muted-foreground">Storage & Activity</p>
          <p className="mt-1 text-xl font-bold">
            {formatFileSize(analytics?.totalStorageBytes ?? 0)}
          </p>
          <p className="text-xs text-muted-foreground mt-1">
            {analytics?.recentActivityCount ?? logs.length} recorded events
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b pb-3">
        {isSuper && (
          <button
            type="button"
            onClick={() => setTab("orgs")}
            className={`btn text-xs ${tab === "orgs" ? "btn-primary" : "btn-outline"}`}
          >
            <Building2 className="h-3.5 w-3.5" /> Organizations & Subscriptions
          </button>
        )}
        {(isSuper || isOrg) && (
          <button
            type="button"
            onClick={() => setTab("members")}
            className={`btn text-xs ${tab === "members" ? "btn-primary" : "btn-outline"}`}
          >
            <UserPlus className="h-3.5 w-3.5" /> Enrollment & Team
          </button>
        )}
        {isSuper && (
          <button
            type="button"
            onClick={() => setTab("users")}
            className={`btn text-xs ${tab === "users" ? "btn-primary" : "btn-outline"}`}
          >
            <Users className="h-3.5 w-3.5" /> All Users
          </button>
        )}
        <button
          type="button"
          onClick={() => setTab("analytics")}
          className={`btn text-xs ${tab === "analytics" ? "btn-primary" : "btn-outline"}`}
        >
          <BarChart3 className="h-3.5 w-3.5" /> Scoped Analytics
        </button>
        <button
          type="button"
          onClick={() => setTab("activity")}
          className={`btn text-xs ${tab === "activity" ? "btn-primary" : "btn-outline"}`}
        >
          <Activity className="h-3.5 w-3.5" /> Activity Logs
        </button>
        {isSuper && (
          <button
            type="button"
            onClick={() => setTab("permissions")}
            className={`btn text-xs ${tab === "permissions" ? "btn-primary" : "btn-outline"}`}
          >
            <KeyRound className="h-3.5 w-3.5" /> Access Permissions
          </button>
        )}
        {isSuper && (
          <button
            type="button"
            onClick={() => setTab("database")}
            className={`btn text-xs ${tab === "database" ? "btn-primary" : "btn-outline"}`}
          >
            <Database className="h-3.5 w-3.5" /> Supabase & Migration
          </button>
        )}
      </div>

      {/* Direct User Personal Card */}
      {!isSuper && !isOrg && (
        <div className="rounded-2xl border bg-card p-6 shadow-card space-y-4">
          <div className="flex items-center gap-2 text-primary font-bold">
            <Sparkles className="h-5 w-5" />
            <span>Direct User Personal Features</span>
          </div>
          <p className="text-sm text-muted-foreground">
            Your Direct User workspace is completely isolated from enterprise tenants. Access your
            personal tools directly:
          </p>
          <div className="flex flex-wrap gap-3">
            <Link to="/record" className="btn btn-primary text-xs">
              <Circle className="h-3.5 w-3.5 fill-current" /> Recording Studio
            </Link>
            <Link to="/videos" className="btn btn-outline text-xs">
              <Video className="h-3.5 w-3.5" /> Personal Media Library
            </Link>
            <Link to="/merge" className="btn btn-outline text-xs">
              Personal Projects & Merge
            </Link>
            <Link to="/settings" className="btn btn-outline text-xs">
              Manage Profile
            </Link>
          </div>
        </div>
      )}

      {/* TAB: Organizations (Super Admin) */}
      {tab === "orgs" && isSuper && (
        <div className="grid gap-6 lg:grid-cols-3">
          <form
            onSubmit={handleRegisterOrg}
            className="rounded-2xl border bg-card p-5 shadow-card space-y-3"
          >
            <h2 className="text-base font-bold flex items-center gap-2">
              <Building2 className="h-4 w-4 text-primary" />
              Register Organization
            </h2>
            <label className="block space-y-1 text-xs font-semibold">
              <span>Institution Type</span>
              <select
                className="input-field"
                value={orgType}
                onChange={(e) => setOrgType(e.target.value as OrganizationType)}
              >
                <option value="company">Company</option>
                <option value="college">College</option>
                <option value="university">University</option>
                <option value="firm">Firm</option>
              </select>
            </label>
            <label className="block space-y-1 text-xs font-semibold">
              <span>Name *</span>
              <input
                className="input-field"
                required
                placeholder="e.g. Stanford Engineering / Acme Corp"
                value={orgName}
                onChange={(e) => setOrgName(e.target.value)}
              />
            </label>
            <div className="grid grid-cols-2 gap-2">
              <label className="block space-y-1 text-xs font-semibold">
                <span>Subscription Plan</span>
                <select
                  className="input-field"
                  value={orgPlan}
                  onChange={(e) => setOrgPlan(e.target.value as typeof orgPlan)}
                >
                  <option value="free">Free</option>
                  <option value="pro">Pro</option>
                  <option value="enterprise">Enterprise</option>
                  <option value="campus">Campus</option>
                </select>
              </label>
              <label className="block space-y-1 text-xs font-semibold">
                <span>Seat Limit</span>
                <input
                  type="number"
                  min={1}
                  className="input-field"
                  value={orgSeats}
                  onChange={(e) => setOrgSeats(Number(e.target.value) || 10)}
                />
              </label>
            </div>
            <label className="block space-y-1 text-xs font-semibold">
              <span>Domain</span>
              <input
                className="input-field"
                placeholder="acme.com"
                value={orgDomain}
                onChange={(e) => setOrgDomain(e.target.value)}
              />
            </label>
            <div className="border-t pt-3 space-y-2">
              <p className="text-xs font-bold text-muted-foreground">
                Initial Organization Admin (Optional)
              </p>
              <input
                className="input-field text-xs"
                placeholder="Admin Full Name"
                value={adminName}
                onChange={(e) => setAdminName(e.target.value)}
              />
              <input
                className="input-field text-xs"
                type="email"
                placeholder="admin@organization.com"
                value={adminEmail}
                onChange={(e) => setAdminEmail(e.target.value)}
              />
              <input
                className="input-field text-xs"
                type="password"
                placeholder="Initial Password (6+ chars)"
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
              />
            </div>
            <button type="submit" className="btn btn-primary w-full text-xs">
              Register & Provision
            </button>
          </form>

          <div className="lg:col-span-2 space-y-3">
            <h2 className="text-base font-bold">
              Registered Companies, Colleges, Universities & Firms ({orgs.length})
            </h2>
            {orgs.length === 0 ? (
              <div className="rounded-2xl border border-dashed bg-card p-8 text-center text-sm text-muted-foreground">
                No enterprise organizations registered yet. Use the form on the left to register
                one.
              </div>
            ) : (
              orgs.map((org) => {
                const Icon = ORG_TYPE_ICONS[org.type] || Building2;
                return (
                  <div
                    key={org.id}
                    className={`rounded-2xl border bg-card p-4 shadow-card transition ${
                      selectedOrgId === org.id ? "border-primary" : ""
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-3">
                        <div className="grid h-10 w-10 place-items-center rounded-xl bg-primary/10 text-primary">
                          <Icon className="h-5 w-5" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-bold">{org.name}</span>
                            <span className="rounded-full bg-muted px-2 py-0.5 text-[10px] font-bold uppercase">
                              {org.type}
                            </span>
                          </div>
                          <p className="text-xs text-muted-foreground">
                            {org.domain || "No domain"} · Plan:{" "}
                            <strong className="uppercase">{org.plan}</strong> (
                            {org.subscriptionStatus})
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedOrgId(org.id);
                          setTab("members");
                        }}
                        className="btn btn-outline text-xs py-1"
                      >
                        Manage Members
                      </button>
                    </div>
                    <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl bg-muted/40 p-2.5 text-xs">
                      <div>
                        Seats:{" "}
                        <strong>
                          {org.memberCount} / {org.seatLimit}
                        </strong>
                      </div>
                      <div>
                        Videos: <strong>{org.videoCount}</strong>
                      </div>
                      <div>
                        Storage: <strong>{formatFileSize(org.storageUsedBytes)}</strong> /{" "}
                        {org.storageLimitGb} GB
                      </div>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* TAB: Members & Enrollment */}
      {tab === "members" && (isSuper || isOrg) && (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-4">
            {isOrgAdminUser && activeOrg && (
              <form
                onSubmit={handleUpdateOrgProfile}
                className="rounded-2xl border bg-card p-5 shadow-card space-y-3"
              >
                <h2 className="text-base font-bold flex items-center gap-2">
                  <CreditCard className="h-4 w-4 text-primary" />
                  Organization Profile
                </h2>
                <input
                  className="input-field text-xs"
                  value={editOrgName}
                  onChange={(e) => setEditOrgName(e.target.value)}
                  placeholder="Organization Name"
                />
                <input
                  className="input-field text-xs"
                  value={editOrgDomain}
                  onChange={(e) => setEditOrgDomain(e.target.value)}
                  placeholder="Domain"
                />
                <button type="submit" className="btn btn-outline w-full text-xs">
                  Save Organization Profile
                </button>
              </form>
            )}

            {(isSuper || isOrgAdminUser) && (
              <form
                onSubmit={handleEnrollMember}
                className="rounded-2xl border bg-card p-5 shadow-card space-y-3"
              >
                <h2 className="text-base font-bold flex items-center gap-2">
                  <UserPlus className="h-4 w-4 text-primary" />
                  Enroll Employee / Student
                </h2>
                {isSuper && orgs.length > 0 && (
                  <select
                    className="input-field text-xs"
                    value={selectedOrgId}
                    onChange={(e) => setSelectedOrgId(e.target.value)}
                  >
                    {orgs.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.name} ({o.type})
                      </option>
                    ))}
                  </select>
                )}
                <input
                  className="input-field text-xs"
                  required
                  placeholder="Full Name *"
                  value={enrollName}
                  onChange={(e) => setEnrollName(e.target.value)}
                />
                <input
                  className="input-field text-xs"
                  required
                  type="email"
                  placeholder="Email ID *"
                  value={enrollEmail}
                  onChange={(e) => setEnrollEmail(e.target.value)}
                />
                <input
                  className="input-field text-xs"
                  placeholder="Designation (e.g. Engineer / Student)"
                  value={enrollDesignation}
                  onChange={(e) => setEnrollDesignation(e.target.value)}
                />
                <select
                  className="input-field text-xs"
                  value={enrollRole}
                  onChange={(e) => setEnrollRole(e.target.value as typeof enrollRole)}
                >
                  <option value="creator">Creator (Employee/Student)</option>
                  <option value="moderator">Moderator</option>
                  <option value="viewer">Viewer</option>
                  <option value="org_admin">Organization Admin</option>
                </select>
                <input
                  className="input-field text-xs"
                  type="password"
                  placeholder="Password (leave empty to generate invite token)"
                  value={enrollPassword}
                  onChange={(e) => setEnrollPassword(e.target.value)}
                />
                <button type="submit" className="btn btn-primary w-full text-xs">
                  Enroll / Send Invite
                </button>
              </form>
            )}
          </div>

          <div className="lg:col-span-2 rounded-2xl border bg-card p-5 shadow-card space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold flex items-center gap-2">
                <Lock className="h-4 w-4 text-primary" />
                Isolated Organization Members ({members.length})
              </h2>
            </div>
            {members.length === 0 ? (
              <p className="text-sm text-muted-foreground py-6 text-center">
                No members enrolled in this organization yet.
              </p>
            ) : (
              <div className="divide-y">
                {members.map((m) => (
                  <div
                    key={m.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
                  >
                    <div>
                      <p className="font-semibold">{m.name}</p>
                      <p className="text-xs text-muted-foreground">
                        {m.email} · {m.designation}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">
                        {m.role}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          m.accountStatus === "active"
                            ? "bg-emerald-500/10 text-emerald-700"
                            : "bg-destructive/10 text-destructive"
                        }`}
                      >
                        {m.accountStatus}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB: All Platform Users (Super Admin) */}
      {tab === "users" && isSuper && (
        <div className="rounded-2xl border bg-card p-5 shadow-card space-y-3">
          <h2 className="text-base font-bold">Platform Users Directory ({platformUsers.length})</h2>
          <div className="divide-y">
            {platformUsers.map((u) => (
              <div
                key={u.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm"
              >
                <div>
                  <p className="font-semibold">
                    {u.name} <span className="text-xs text-muted-foreground">({u.email})</span>
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Category: <strong>{u.userCategory}</strong> · {u.organization}
                  </p>
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <span className="rounded bg-muted px-2 py-0.5 font-semibold">{u.role}</span>
                  <span className="rounded bg-emerald-500/10 px-2 py-0.5 text-emerald-700 font-semibold">
                    {u.accountStatus}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB: Scoped Analytics */}
      {tab === "analytics" && analytics && (
        <div className="rounded-2xl border bg-card p-5 shadow-card space-y-4">
          <h2 className="text-base font-bold">
            {analytics.scope === "platform"
              ? "Platform Analytics Breakdown"
              : analytics.scope === "organization"
                ? "Company / Institution Analytics"
                : "Personal Direct User Analytics"}
          </h2>
          {analytics.organizationBreakdown.length > 0 ? (
            <div className="divide-y">
              {analytics.organizationBreakdown.map((item) => (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                >
                  <div>
                    <p className="font-semibold">{item.name}</p>
                    <p className="text-xs text-muted-foreground uppercase">
                      {item.type} · {item.plan} ({item.subscriptionStatus})
                    </p>
                  </div>
                  <div className="flex gap-4 text-xs">
                    <span>
                      Seats:{" "}
                      <strong>
                        {item.memberCount}/{item.seatLimit}
                      </strong>
                    </span>
                    <span>
                      Videos: <strong>{item.videoCount}</strong>
                    </span>
                    <span>
                      Storage: <strong>{formatFileSize(item.storageUsedBytes)}</strong>
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              Personal totals: <strong>{analytics.totalVideos}</strong> videos ·{" "}
              <strong>{analytics.totalViews}</strong> views ·{" "}
              <strong>{formatFileSize(analytics.totalStorageBytes)}</strong> used.
            </p>
          )}
        </div>
      )}

      {/* TAB: Activity Logs */}
      {tab === "activity" && (
        <div className="rounded-2xl border bg-card p-5 shadow-card space-y-3">
          <h2 className="text-base font-bold">Scoped Activity & Audit Trail ({logs.length})</h2>
          {logs.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4">No activity events recorded yet.</p>
          ) : (
            <div className="divide-y max-h-96 overflow-y-auto">
              {logs.map((l) => (
                <div key={l.id} className="py-2.5 text-xs flex flex-wrap justify-between gap-2">
                  <div>
                    <span className="font-bold text-primary">{l.action}</span>{" "}
                    <span className="font-semibold">{l.actorName}</span> — {l.details}
                  </div>
                  <span className="text-muted-foreground">
                    {new Date(l.timestamp).toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB: Access Permissions (Super Admin) */}
      {tab === "permissions" && isSuper && (
        <div className="rounded-2xl border bg-card p-5 shadow-card space-y-3 overflow-x-auto">
          <h2 className="text-base font-bold">Enterprise Role Access Matrix</h2>
          <table className="w-full text-xs">
            <thead>
              <tr className="border-b text-left text-muted-foreground">
                <th className="py-2 pr-3">Permission</th>
                <th className="px-2 py-2">Super Admin</th>
                <th className="px-2 py-2">Org Admin</th>
                <th className="px-2 py-2">Creator</th>
                <th className="px-2 py-2">Moderator</th>
                <th className="px-2 py-2">Viewer</th>
                <th className="px-2 py-2">Direct User</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {permissions.map((rule) => (
                <tr key={rule.key}>
                  <td className="py-2.5 pr-3">
                    <p className="font-semibold">{rule.label}</p>
                    <p className="text-[11px] text-muted-foreground">{rule.description}</p>
                  </td>
                  {(
                    [
                      "super_admin",
                      "org_admin",
                      "creator",
                      "moderator",
                      "viewer",
                      "direct_user",
                    ] as const
                  ).map((r) => (
                    <td key={r} className="px-2 py-2">
                      <input
                        type="checkbox"
                        checked={rule[r]}
                        disabled={r === "super_admin"}
                        onChange={(e) => void handleTogglePermission(rule.key, r, e.target.checked)}
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB: Supabase Database & Google Sheets Migration (Super Admin) */}
      {tab === "database" && isSuper && (
        <div className="space-y-4">
          <div className="rounded-2xl border bg-card p-5 shadow-card space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold flex items-center gap-2">
                  <Database className="h-4 w-4 text-primary" />
                  Supabase Primary Database & Storage
                </h2>
                <p className="text-xs text-muted-foreground">
                  29-table schema, 11 SQL validation functions, and Row Level Security (RLS)
                  migrations ready in <code>supabase/migrations/</code>.
                </p>
              </div>
              <span
                className={`rounded-full px-3 py-1 text-xs font-bold ${
                  supabaseStatus?.connected
                    ? "bg-emerald-500/10 text-emerald-700"
                    : "bg-amber-500/10 text-amber-700"
                }`}
              >
                {supabaseStatus?.connected
                  ? "Connected"
                  : supabaseStatus?.configured
                    ? "Connection Error"
                    : "Awaiting Supabase Credentials"}
              </span>
            </div>
            <div className="grid gap-3 sm:grid-cols-3 text-xs">
              <div className="rounded-xl bg-muted/40 p-3">
                Endpoint: <strong>{supabaseStatus?.urlMasked || "Not configured"}</strong>
              </div>
              <div className="rounded-xl bg-muted/40 p-3">
                Bucket: <strong>{supabaseStatus?.storageBucket || "loom-videos"}</strong>
              </div>
              <div className="rounded-xl bg-muted/40 p-3">
                Schema Tables: <strong>{supabaseStatus?.requiredTablesCount ?? 29}</strong>
              </div>
            </div>
            {supabaseStatus?.error && (
              <p className="text-xs text-destructive">{supabaseStatus.error}</p>
            )}
          </div>

          <div className="rounded-2xl border bg-card p-5 shadow-card space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-base font-bold">Google Sheets → Supabase Data Migration</h2>
                <p className="text-xs text-muted-foreground">
                  Non-destructive import with duplicate detection, field validation, and report
                  tracking. Source Google Sheets rows are never deleted.
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={runningMigration}
                  onClick={() => void handleRunMigration(true)}
                  className="btn btn-outline text-xs"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${runningMigration ? "animate-spin" : ""}`} />
                  Validate (Dry Run)
                </button>
                <button
                  type="button"
                  disabled={runningMigration}
                  onClick={() => void handleRunMigration(false)}
                  className="btn btn-primary text-xs"
                >
                  Run Import to Supabase
                </button>
              </div>
            </div>

            {migrationReports.length === 0 ? (
              <p className="text-xs text-muted-foreground py-4 text-center">
                No migration runs recorded yet.
              </p>
            ) : (
              <div className="divide-y">
                {migrationReports.map((rep) => (
                  <div key={rep.id} className="py-3 text-xs space-y-1">
                    <div className="flex items-center justify-between">
                      <span className="font-bold uppercase text-primary">
                        {rep.status} {rep.dryRun ? "(Dry Run)" : ""}
                      </span>
                      <span className="text-muted-foreground">
                        {new Date(rep.startedAt).toLocaleString()}
                      </span>
                    </div>
                    <p>{rep.message}</p>
                    <p className="text-muted-foreground">
                      Read: {rep.totals.read} · Valid: {rep.totals.valid} · Inserted:{" "}
                      {rep.totals.inserted} · Updated: {rep.totals.updated} · Duplicates Skipped:{" "}
                      {rep.totals.skippedDuplicates} · Failed: {rep.totals.failed}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
