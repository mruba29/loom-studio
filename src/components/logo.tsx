import { Link } from "@tanstack/react-router";

export function Logo({ showInternship = false }: { showInternship?: boolean }) {
  return (
    <Link to="/dashboard" className="flex items-center gap-2.5 font-bold tracking-tight group">
      <img
        src="/rit-logo.png"
        alt="Ramco Institute of Technology"
        className="h-9 w-auto shrink-0 object-contain"
      />
      <div className="flex flex-col leading-none">
        <span className="text-base sm:text-lg font-extrabold tracking-tight text-foreground">
          TRUSTGRID
        </span>
        {showInternship && (
          <span className="text-[10px] font-semibold tracking-wide text-muted-foreground mt-0.5">
            AI SDE/FDE Internship 2028 G3
          </span>
        )}
      </div>
    </Link>
  );
}
