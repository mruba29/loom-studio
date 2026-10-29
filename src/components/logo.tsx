import { Link } from "@tanstack/react-router";

export function Logo() {
  return (
    <Link to="/dashboard" className="flex items-center gap-2 font-bold tracking-tight">
      <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-gradient shadow-glow">
        <span className="h-3 w-3 rounded-full bg-primary-foreground" />
      </span>
      <span className="text-lg">Loom Studio</span>
    </Link>
  );
}
