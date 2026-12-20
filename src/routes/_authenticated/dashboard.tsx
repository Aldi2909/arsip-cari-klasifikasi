import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { UploadCloud } from "lucide-react";

import { DocumentRow } from "@/components/document-row";
import { RouteError, RouteNotFound } from "@/components/route-states";
import { Button } from "@/components/ui/button";
import { categoriesQuery, defaultFilters, documentsQuery } from "@/lib/documents";
import { categoryCode } from "@/lib/format";

const title = "Ringkasan — ArsipKu";
const description = "Ringkasan arsip: jumlah dokumen per kategori dan dokumen terbaru.";
const mineFilters = { ...defaultFilters, mine: true };

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(categoriesQuery),
      context.queryClient.ensureQueryData(documentsQuery(defaultFilters)),
      context.queryClient.ensureQueryData(documentsQuery(mineFilters)),
    ]);
  },
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: Dashboard,
});

function Dashboard() {
  const { data: categories } = useSuspenseQuery(categoriesQuery);
  const { data: recent } = useSuspenseQuery(documentsQuery(defaultFilters));
  const { data: mine } = useSuspenseQuery(documentsQuery(mineFilters));

  const total = categories.reduce((sum, c) => sum + Number(c.doc_count), 0);
  const used = categories.filter((c) => Number(c.doc_count) > 0).length;
  const max = Math.max(1, ...categories.map((c) => Number(c.doc_count)));

  return (
    <div className="grid gap-12">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="font-mono text-xs tracking-widest text-muted-foreground uppercase">Ringkasan</p>
          <h1 className="mt-2 text-4xl font-medium">Arsip kampus</h1>
        </div>
        <Button asChild>
          <Link to="/upload">
            <UploadCloud className="size-4" />
            Unggah dokumen
          </Link>
        </Button>
      </div>

      <dl className="grid gap-px overflow-hidden rounded-md border border-border bg-border sm:grid-cols-3">
        {[
          { label: "Total dokumen", value: total },
          { label: "Dokumen saya", value: mine.total },
          { label: "Kategori terpakai", value: `${used} / ${categories.length}` },
        ].map((s) => (
          <div key={s.label} className="bg-card p-6">
            <dt className="text-sm text-muted-foreground">{s.label}</dt>
            <dd className="mt-2 font-display text-5xl font-medium">{s.value}</dd>
          </div>
        ))}
      </dl>

      <div className="grid gap-12 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
        <section aria-labelledby="per-kategori">
          <h2 id="per-kategori" className="text-2xl font-medium">
            Per kategori
          </h2>
          <ul className="mt-4">
            {categories.map((c) => (
              <li key={c.id}>
                <Link
                  to="/documents"
                  search={{ cat: c.id }}
                  className="grid grid-cols-[3rem_minmax(0,1fr)_auto] items-center gap-3 border-b border-border py-3 transition-colors hover:bg-accent/50"
                >
                  <span className="font-mono text-xs font-medium text-primary">{categoryCode(c.name)}</span>
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium">{c.name}</span>
                    <span className="mt-1.5 block h-1 rounded-full bg-muted">
                      <span
                        className="block h-1 rounded-full bg-primary"
                        style={{ width: `${(Number(c.doc_count) / max) * 100}%` }}
                      />
                    </span>
                  </span>
                  <span className="font-mono text-sm tabular-nums">{Number(c.doc_count)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="terbaru">
          <div className="flex items-baseline justify-between gap-4">
            <h2 id="terbaru" className="text-2xl font-medium">
              Dokumen terbaru
            </h2>
            <Link to="/documents" className="text-sm underline underline-offset-4">
              Lihat semua
            </Link>
          </div>
          {recent.rows.length === 0 ? (
            <div className="mt-4 rounded-md border border-dashed border-border p-10 text-center">
              <p className="font-display text-xl">Arsip masih kosong</p>
              <p className="mt-2 text-sm text-muted-foreground">
                Unggah dokumen pertama, AI akan mengusulkan kategorinya.
              </p>
              <Button asChild className="mt-5">
                <Link to="/upload">Unggah dokumen</Link>
              </Button>
            </div>
          ) : (
            <ul className="mt-2 border-t border-border">
              {recent.rows.slice(0, 5).map((doc) => (
                <DocumentRow key={doc.id} doc={doc} />
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
