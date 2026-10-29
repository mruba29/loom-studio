import { Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Logo } from "./logo";
import { useVideos } from "@/lib/video-store";
import { Sparkles, Shield, User, Video, Eye, ArrowRight, Check } from "lucide-react";
import type { UserRole } from "@/lib/videos";

export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const nav = useNavigate();
  const { setUser, setRole } = useVideos();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [selectedRole, setSelectedRole] = useState<UserRole>("creator");
  const [loading, setLoading] = useState(false);
  const [agreeTerms, setAgreeTerms] = useState(true);

  const isSignup = mode === "signup";

  const handleAuth = (customRole?: UserRole, customEmail?: string, customName?: string) => {
    setLoading(true);
    setTimeout(() => {
      const targetRole = customRole || selectedRole;
      const targetEmail = customEmail || email || "alex@example.com";
      const targetName =
        customName || name || (targetEmail.split("@")[0] ? targetEmail.split("@")[0]! : "User");

      setUser({
        id: `u-${Date.now()}`,
        name: targetName.charAt(0).toUpperCase() + targetName.slice(1),
        email: targetEmail,
        role: targetRole,
        title:
          targetRole === "admin"
            ? "Platform Administrator"
            : targetRole === "moderator"
              ? "Content Moderator"
              : "Video Creator",
      });
      setRole(targetRole);
      setLoading(false);
      nav({ to: "/dashboard" });
    }, 450);
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-2 bg-background">
      <div className="flex flex-col justify-center px-6 py-12 sm:px-12 lg:px-16">
        <div className="mx-auto w-full max-w-md">
          <div className="flex items-center justify-between">
            <Logo />
            <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              Demo Environment
            </span>
          </div>

          <h1 className="mt-8 text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
            {isSignup ? "Create your workspace" : "Welcome back"}
          </h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {isSignup
              ? "Start recording, publishing and sharing video messages asynchronously."
              : "Access your videos, library, and studio dashboard."}
          </p>

          {/* Quick Demo Persona Shortcuts */}
          <div className="mt-6 rounded-2xl border bg-muted/30 p-3.5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-1">
                <Sparkles className="h-3.5 w-3.5 text-primary" />
                1-Click Demo Login
              </span>
              <span className="text-[10px] text-muted-foreground">Switch personas</span>
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <button
                type="button"
                onClick={() => handleAuth("admin", "admin@loomstudio.io", "Alex Morgan")}
                className="flex flex-col items-center justify-center rounded-xl border bg-card p-2 text-xs font-semibold shadow-xs hover:border-primary hover:text-primary transition"
              >
                <Shield className="h-4 w-4 mb-1 text-purple-600" />
                <span>Admin</span>
              </button>
              <button
                type="button"
                onClick={() => handleAuth("creator", "creator@loomstudio.io", "Elena Rostova")}
                className="flex flex-col items-center justify-center rounded-xl border bg-card p-2 text-xs font-semibold shadow-xs hover:border-primary hover:text-primary transition"
              >
                <Video className="h-4 w-4 mb-1 text-blue-600" />
                <span>Creator</span>
              </button>
              <button
                type="button"
                onClick={() => handleAuth("moderator", "mod@loomstudio.io", "Marcus Vance")}
                className="flex flex-col items-center justify-center rounded-xl border bg-card p-2 text-xs font-semibold shadow-xs hover:border-primary hover:text-primary transition"
              >
                <Eye className="h-4 w-4 mb-1 text-amber-600" />
                <span>Moderator</span>
              </button>
              <button
                type="button"
                onClick={() => handleAuth("viewer", "viewer@loomstudio.io", "Sarah Connor")}
                className="flex flex-col items-center justify-center rounded-xl border bg-card p-2 text-xs font-semibold shadow-xs hover:border-primary hover:text-primary transition"
              >
                <User className="h-4 w-4 mb-1 text-emerald-600" />
                <span>Viewer</span>
              </button>
            </div>
          </div>

          <div className="relative my-6 text-center">
            <div className="absolute inset-0 flex items-center">
              <div className="w-full border-t border-border" />
            </div>
            <span className="relative bg-background px-3 text-xs uppercase tracking-wider text-muted-foreground">
              Or continue with email
            </span>
          </div>

          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              handleAuth();
            }}
          >
            {isSignup && (
              <>
                <label className="block space-y-1.5 text-sm font-semibold">
                  <span>Full name</span>
                  <input
                    className="input-field"
                    required
                    placeholder="e.g. Alex Morgan"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                  />
                </label>

                <div className="space-y-1.5">
                  <span className="text-sm font-semibold">Select your account role</span>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedRole("creator")}
                      className={`rounded-xl border p-2.5 text-left text-xs transition ${
                        selectedRole === "creator"
                          ? "border-primary bg-primary/5 font-semibold text-primary"
                          : "border-border hover:bg-muted"
                      }`}
                    >
                      <p className="font-bold flex items-center justify-between">
                        Creator
                        {selectedRole === "creator" && <Check className="h-3.5 w-3.5" />}
                      </p>
                      <p className="text-[11px] text-muted-foreground mt-0.5">
                        Record, upload & share
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedRole("viewer")}
                      className={`rounded-xl border p-2.5 text-left text-xs transition ${
                        selectedRole === "viewer"
                          ? "border-primary bg-primary/5 font-semibold text-primary"
                          : "border-border hover:bg-muted"
                      }`}
                    >
                      <p className="font-bold flex items-center justify-between">
                        Viewer
                        {selectedRole === "viewer" && <Check className="h-3.5 w-3.5" />}
                      </p>
                      <p className="text-[11px] text-muted-foreground mt-0.5">
                        Watch, comment & review
                      </p>
                    </button>
                  </div>
                </div>
              </>
            )}

            <label className="block space-y-1.5 text-sm font-semibold">
              <span>Work email address</span>
              <input
                className="input-field"
                type="email"
                required
                placeholder="name@company.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </label>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-sm font-semibold">Password</span>
                {!isSignup && (
                  <Link
                    to="/forgot-password"
                    className="text-xs font-semibold text-primary hover:underline"
                  >
                    Forgot password?
                  </Link>
                )}
              </div>
              <input
                className="input-field"
                type="password"
                required
                minLength={6}
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            </div>

            {isSignup && (
              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="terms"
                  checked={agreeTerms}
                  onChange={(e) => setAgreeTerms(e.target.checked)}
                  className="h-4 w-4 rounded border-input accent-primary"
                  required
                />
                <label htmlFor="terms" className="text-xs text-muted-foreground">
                  I agree to the Terms of Service and Privacy Policy.
                </label>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="btn btn-primary w-full py-3 text-sm font-bold shadow-glow"
            >
              {loading ? (
                <span className="inline-flex items-center gap-2">
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                  Authenticating…
                </span>
              ) : (
                <span className="inline-flex items-center gap-2">
                  {isSignup ? "Create workspace account" : "Log in to workspace"}
                  <ArrowRight className="h-4 w-4" />
                </span>
              )}
            </button>
          </form>

          <p className="mt-8 text-center text-sm text-muted-foreground">
            {isSignup ? "Already have an account? " : "New to Loom Studio? "}
            <Link
              to={isSignup ? "/login" : "/signup"}
              className="font-bold text-primary hover:underline"
            >
              {isSignup ? "Log in instead" : "Sign up for free"}
            </Link>
          </p>
        </div>
      </div>

      {/* Hero Visual Column */}
      <div className="hidden bg-brand-gradient p-12 lg:flex lg:flex-col lg:justify-between relative overflow-hidden shadow-2xl">
        <div className="relative z-10 flex items-center justify-between">
          <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-bold text-white backdrop-blur-md">
            Loom Studio 2.0
          </span>
          <span className="text-xs text-white/80 font-medium">Enterprise Ready</span>
        </div>

        <div className="relative z-10 my-auto max-w-lg space-y-6">
          <h2 className="text-4xl font-extrabold leading-tight text-white sm:text-5xl">
            Say it with video. Skip the calendar fatigue.
          </h2>
          <p className="text-lg text-white/85 leading-relaxed">
            Record your screen, camera and audio right in your browser. Share async video messages,
            track views, and moderate content with enterprise RBAC controls.
          </p>

          <div className="grid grid-cols-2 gap-4 pt-4">
            <div className="rounded-2xl bg-white/10 p-4 backdrop-blur-md border border-white/20 text-white">
              <p className="text-2xl font-black">4K / 60fps</p>
              <p className="text-xs text-white/80 mt-1">High fidelity screen & webcam capture</p>
            </div>
            <div className="rounded-2xl bg-white/10 p-4 backdrop-blur-md border border-white/20 text-white">
              <p className="text-2xl font-black">Instant Share</p>
              <p className="text-xs text-white/80 mt-1">Time-stamped comments & reactions</p>
            </div>
          </div>
        </div>

        <div className="relative z-10 text-xs text-white/70">
          © 2026 Loom Studio Platform. All UI components are production-ready.
        </div>
      </div>
    </div>
  );
}
