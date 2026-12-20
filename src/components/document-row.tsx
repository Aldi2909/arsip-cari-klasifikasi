import { Link } from "@tanstack/react-router";

import type { DocumentListRow } from "@/lib/documents";
import { categoryCode, formatDate } from "@/lib/format";

export function DocumentRow({ doc }: { doc: DocumentListRow }) {
  return (
    <li>
      <Link
        to="/documents/$id"
        params={{ id: doc.id }}
        className="group grid grid-cols-[4.5rem_minmax(0,1fr)] gap-4 border-b border-border px-1 py-5 transition-colors hover:bg-accent/50 sm:grid-cols-[6rem_minmax(0,1fr)] sm:px-3"
      >
        <div className="font-mono text-xs leading-5 text-muted-foreground">
          <div className="font-medium text-primary">{categoryCode(doc.category_name)}</div>
          <div>{doc.year ?? "—"}</div>
        </div>
        <div className="min-w-0">
          <h3 className="text-lg leading-snug font-medium text-foreground group-hover:underline group-hover:decoration-highlight group-hover:decoration-2 group-hover:underline-offset-4">
            {doc.title}
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">
            {doc.author || "Penulis tidak dicantumkan"} · {doc.category_name} ·{" "}
            {formatDate(doc.created_at)}
          </p>
          {doc.summary ? (
            <p className="mt-2 line-clamp-2 text-sm text-foreground/80">{doc.summary}</p>
          ) : null}
          {doc.keywords.length > 0 ? (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {doc.keywords.slice(0, 6).map((k) => (
                <span
                  key={k}
                  className="rounded-sm border border-border bg-card px-1.5 py-0.5 font-mono text-[11px] text-muted-foreground"
                >
                  {k}
                </span>
              ))}
            </div>
          ) : null}
        </div>
      </Link>
    </li>
  );
}
