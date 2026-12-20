import { cn } from "@/lib/utils";

export function AppLogo({ className }: { className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <svg viewBox="0 0 32 32" className="size-7 shrink-0" aria-hidden="true">
        <rect width="32" height="32" rx="6" className="fill-primary" />
        <path d="M9 7h10l4 4v14H9z" className="fill-primary-foreground" />
        <path d="M19 7v4h4" fill="none" className="stroke-primary" strokeWidth="1.2" />
        <path
          d="M12 15h8M12 18.5h8M12 22h5"
          className="stroke-highlight"
          strokeWidth="1.6"
          strokeLinecap="round"
        />
      </svg>
      <span className="font-display text-xl font-semibold tracking-tight">ArsipKu</span>
    </span>
  );
}
