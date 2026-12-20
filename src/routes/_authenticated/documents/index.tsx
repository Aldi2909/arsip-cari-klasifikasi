import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Search, X } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";

import { DocumentRow } from "@/components/document-row";
import { RouteError, RouteNotFound } from "@/components/route-states";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { categoriesQuery, documentsQuery, isUuid, PAGE_SIZE, type DocFilters } from "@/lib/documents";

const title = "Dokumen — ArsipKu";
const description = "Cari dokumen akademik menurut judul, penulis, kata kunci, isi, kategori, dan tahun.";

type DocSearch = { q?: string; cat?: string; year?: number; mine?: boolean; page?: number };

const toFilters = (s: DocSearch): DocFilters => ({
  q: s.q ?? "",
  cat: s.cat ?? null,
  year: s.year ?? null,
  mine: s.mine ?? false,
  page: s.page ?? 1,
});

const toSearch = (f: DocFilters): DocSearch => ({
  ...(f.q ? { q: f.q } : {}),
  ...(f.cat ? { cat: f.cat } : {}),
  ...(f.year !== null ? { year: f.year } : {}),
  ...(f.mine ? { mine: true } : {}),
  ...(f.page > 1 ? { page: f.page } : {}),
});

export const Route = createFileRoute("/_authenticated/documents/")({
  validateSearch: (s: Record<string, unknown>): DocSearch => {
    const q = s["q"];
    const cat = s["cat"];
    const year = Number(s["year"]);
    const page = Number(s["page"]);
    return {
      ...(typeof q === "string" && q.trim() ? { q: q.trim().slice(0, 200) } : {}),
      ...(typeof cat === "string" && isUuid(cat) ? { cat } : {}),
      ...(Number.isInteger(year) && year >= 1900 && year <= 2200 ? { year } : {}),
      ...(s["mine"] === true || s["mine"] === "true" ? { mine: true } : {}),
      ...(Number.isInteger(page) && page > 1 ? { page } : {}),
    };
  },
  loaderDeps: ({ search }) => toFilters(search),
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
  loader: async ({ context, deps }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(categoriesQuery),
      context.queryClient.ensureQueryData(documentsQuery(deps)),
    ]);
  },
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: DocumentsPage,
});

const ALL = "all";

function DocumentsPage() {
  const filters = toFilters(Route.useSearch());
  const navigate = Route.useNavigate();
  const { data: categories } = useSuspenseQuery(categoriesQuery);
  const { data } = useSuspenseQuery(documentsQuery(filters));

  const [text, setText] = useState(filters.q);
  const [yearText, setYearText] = useState(filters.year?.toString() ?? "");
  useEffect(() => setText(filters.q), [filters.q]);
  useEffect(() => setYearText(filters.year?.toString() ?? ""), [filters.year]);

  const apply = (patch: Partial<DocFilters>) => {
    void navigate({ to: "/documents", search: toSearch({ ...filters, page: 1, ...patch }) });
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    const year = Number(yearText);
    apply({
      q: text.trim(),
      year: yearText && Number.isInteger(year) && year >= 1900 ? year : null,
    });
  };

  const pages = Math.max(1, Math.ceil(data.total / PAGE_SIZE));
  const hasFilters = Boolean(filters.q || filters.cat || filters.year !== null || filters.mine);
  const first = (filters.page - 1) * PAGE_SIZE + 1;

  return (
    <div>
      <p className="font-mono text-xs tracking-widest text-muted-foreground uppercase">Katalog</p>
      <h1 className="mt-2 text-4xl font-medium">Cari dokumen</h1>

      <form onSubmit={onSubmit} className="mt-8 grid gap-4 rounded-md border border-border bg-card p-4 sm:p-5">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-2">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              aria-label="Kata pencarian"
              placeholder="Judul, penulis, kata kunci, atau isi dokumen"
              className="h-11 pl-9 text-base"
              value={text}
              onChange={(e) => setText(e.target.value)}
            />
          </div>
          <Button type="submit" className="h-11">
            Cari
          </Button>
        </div>
        <div className="flex flex-wrap items-end gap-4">
          <div className="grid w-full gap-1.5 sm:w-60">
            <Label htmlFor="filter-cat" className="text-xs text-muted-foreground">
              Kategori
            </Label>
            <Select
              value={filters.cat ?? ALL}
              onValueChange={(v) => apply({ cat: v === ALL ? null : v })}
            >
              <SelectTrigger id="filter-cat">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL}>Semua kategori</SelectItem>
                {categories.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name} ({Number(c.doc_count)})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid w-28 gap-1.5">
            <Label htmlFor="filter-year" className="text-xs text-muted-foreground">
              Tahun
            </Label>
            <Input
              id="filter-year"
              inputMode="numeric"
              maxLength={4}
              placeholder="Semua"
              value={yearText}
              onChange={(e) => setYearText(e.target.value.replace(/\D/g, ""))}
            />
          </div>
          <div className="flex h-9 items-center gap-2">
            <Checkbox
              id="filter-mine"
              checked={filters.mine}
              onCheckedChange={(v) => apply({ mine: v === true })}
            />
            <Label htmlFor="filter-mine" className="text-sm font-normal">
              Hanya dokumen saya
            </Label>
          </div>
          {hasFilters ? (
            <Button asChild variant="ghost" size="sm" className="ml-auto">
              <Link to="/documents">
                <X className="size-4" />
                Hapus saringan
              </Link>
            </Button>
          ) : null}
        </div>
      </form>

      <p className="mt-8 text-sm text-muted-foreground" role="status">
        {data.total === 0
          ? "Tidak ada dokumen"
          : `Menampilkan ${first}–${first + data.rows.length - 1} dari ${data.total} dokumen`}
        {filters.q ? ` untuk “${filters.q}”` : ""}
      </p>

      {data.rows.length === 0 ? (
        <div className="mt-4 rounded-md border border-dashed border-border p-12 text-center">
          <p className="font-display text-2xl">
            {hasFilters ? "Tidak ada yang cocok" : "Arsip masih kosong"}
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            {hasFilters
              ? "Coba kata lain atau hapus beberapa saringan."
              : "Unggah dokumen pertama untuk mulai mengisi arsip."}
          </p>
          <Button asChild className="mt-5" variant={hasFilters ? "outline" : "default"}>
            {hasFilters ? <Link to="/documents">Hapus saringan</Link> : <Link to="/upload">Unggah dokumen</Link>}
          </Button>
        </div>
      ) : (
        <ul className="mt-3 border-t border-border">
          {data.rows.map((doc) => (
            <DocumentRow key={doc.id} doc={doc} />
          ))}
        </ul>
      )}

      {pages > 1 ? (
        <nav className="mt-8 flex items-center justify-between gap-4" aria-label="Halaman">
          <Button
            variant="outline"
            disabled={filters.page <= 1}
            onClick={() => apply({ page: filters.page - 1 })}
          >
            Sebelumnya
          </Button>
          <span className="font-mono text-sm text-muted-foreground">
            {filters.page} / {pages}
          </span>
          <Button
            variant="outline"
            disabled={filters.page >= pages}
            onClick={() => apply({ page: filters.page + 1 })}
          >
            Berikutnya
          </Button>
        </nav>
      ) : null}
    </div>
  );
}
