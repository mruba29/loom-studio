import { Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { Logo } from "./logo";
import { useVideos } from "@/lib/video-store";

/** UI-only auth. No backend in this phase — submitting just enters the app locally. */
export function AuthForm({ mode }: { mode: "login" | "signup" }) {
  const nav = useNavigate();
  const { setUser } = useVideos();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const isSignup = mode === "signup";

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="flex flex-col justify-center px-6 py-12 sm:px-12">
        <div className="mx-auto w-full max-w-sm">
          <Logo />
          <h1 className="mt-10 text-3xl font-bold tracking-tight">{isSignup ? "Create your account" : "Welcome back"}</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {isSignup ? "Start recording and sharing in seconds." : "Log in to your workspace."}
          </p>
          <form
            className="mt-8 space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              setUser({ name: name || email.split("@")[0] || "User", email });
              nav({ to: "/dashboard" });
            }}
          >
            {isSignup && (
              <label className="block space-y-1.5 text-sm font-medium">
                <span>Full name</span>
                <input className="input-field" required value={name} onChange={(e) => setName(e.target.value)} />
              </label>
            )}
            <label className="block space-y-1.5 text-sm font-medium">
              <span>Email</span>
              <input className="input-field" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </label>
            <label className="block space-y-1.5 text-sm font-medium">
              <span>Password</span>
              <input className="input-field" type="password" required minLength={6} value={password} onChange={(e) => setPassword(e.target.value)} />
            </label>
            <button className="btn btn-primary w-full py-2.5">{isSignup ? "Sign up" : "Log in"}</button>
            <p className="rounded-lg bg-muted p-3 text-xs text-muted-foreground">
              Demo mode: accounts are not stored yet — authentication will be connected in a later phase.
            </p>
          </form>
          <p className="mt-6 text-center text-sm text-muted-foreground">
            {isSignup ? "Already have an account? " : "New to LoomClone? "}
            <Link to={isSignup ? "/login" : "/signup"} className="font-semibold text-primary">
              {isSignup ? "Log in" : "Sign up"}
            </Link>
          </p>
        </div>
      </div>
      <div className="hidden bg-brand-gradient p-12 lg:flex lg:flex-col lg:justify-end">
        <h2 className="max-w-md text-4xl font-bold leading-tight text-primary-foreground">Say it with video. Skip the meeting.</h2>
        <p className="mt-4 max-w-md text-primary-foreground/80">Record your screen and camera, then share a link in one click.</p>
      </div>
    </div>
  );
}
