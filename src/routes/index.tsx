import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { FolderTree, Search, Sparkles, UploadCloud } from "lucide-react";
import { useEffect } from "react";

import { AppLogo } from "@/components/app-logo";
import { Button } from "@/components/ui/button";
import { POST_LOGIN_FLAG, useAuth } from "@/hooks/use-auth";

const title = "ArsipKu — Kelola, cari, dan klasifikasikan dokumen akademik";
const description =
  "Unggah skripsi, jurnal, dan dokumen kampus. ArsipKu membaca isinya, mengusulkan kategori secara otomatis, dan membuat semuanya mudah dicari.";

// The home route ships no og:image, so serve-time hosting can inject the
// project's social preview (explicit og:image or latest screenshot).
export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

const features = [
  {
    icon: UploadCloud,
    name: "Kelola",
    text: "Unggah PDF, Word, atau teks. Setiap dokumen disimpan bersama judul, penulis, tahun, ringkasan, dan kata kunci.",
  },
  {
    icon: Sparkles,
    name: "Klasifikasi otomatis",
    text: "AI membaca isi dokumen lalu mengusulkan kategori dan metadata. Anda tetap bisa mengubahnya sebelum disimpan.",
  },
  {
    icon: Search,
    name: "Cari",
    text: "Temukan dokumen dari judul, penulis, kata kunci, bahkan isi teksnya. Saring menurut kategori dan tahun.",
  },
];

const categories = [
  "Skripsi",
  "Tesis",
  "Disertasi",
  "Jurnal Ilmiah",
  "Makalah",
  "Laporan Penelitian",
  "Modul Kuliah",
  "Surat & Administrasi",
];

function Index() {
  const { user } = useAuth();
  const navigate = useNavigate();

  // After a Google or Lovable sign-in the browser returns here; continue to the archive.
  useEffect(() => {
    if (user && window.sessionStorage.getItem(POST_LOGIN_FLAG)) {
      window.sessionStorage.removeItem(POST_LOGIN_FLAG);
      void navigate({ to: "/dashboard" });
    }
  }, [user, navigate]);

  return (
    <div className="min-h-screen bg-background">
      <header className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5">
        <AppLogo />
        {user ? (
          <Button asChild>
            <Link to="/dashboard">Buka arsip</Link>
          </Button>
        ) : (
          <Button asChild variant="outline">
            <Link to="/auth">Masuk</Link>
          </Button>
        )}
      </header>

      <main>
        <section className="mx-auto grid max-w-6xl gap-12 px-5 pt-10 pb-20 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)] lg:items-center lg:pt-20">
          <div>
            <p className="font-mono text-xs tracking-widest text-muted-foreground uppercase">
              Sistem informasi dokumen digital
            </p>
            <h1 className="mt-4 text-5xl leading-[1.05] font-medium text-foreground sm:text-6xl">
              Arsip akademik kampus,{" "}
              <span className="bg-linear-to-t from-highlight/60 from-35% to-transparent to-35%">
                tertata
              </span>{" "}
              dan mudah ditemukan.
            </h1>
            <p className="mt-6 max-w-xl text-lg text-muted-foreground">{description}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button asChild size="lg">
                <Link to={user ? "/upload" : "/auth"}>Mulai unggah dokumen</Link>
              </Button>
              <Button asChild size="lg" variant="ghost">
                <a href="#cara-kerja">Lihat cara kerjanya</a>
              </Button>
            </div>
          </div>

          <div aria-hidden="true" className="relative mx-auto w-full max-w-md">
            <div className="absolute inset-0 translate-x-3 translate-y-3 rounded-md border border-border bg-secondary" />
            <div className="relative rounded-md border border-border bg-card p-6 shadow-card">
              <div className="flex items-start justify-between gap-4 border-b border-dashed border-border pb-4 font-mono text-xs text-muted-foreground">
                <span>
                  <span className="font-medium text-primary">SKR</span> · 2024
                </span>
                <span className="rounded-sm bg-highlight px-1.5 py-0.5 text-highlight-foreground">
                  Usulan AI: Skripsi
                </span>
              </div>
              <p className="mt-4 font-display text-2xl leading-snug">
                Analisis Sentimen Ulasan Aplikasi Menggunakan Naive Bayes
              </p>
              <p className="mt-2 text-sm text-muted-foreground">Rahma Aulia · Teknik Informatika</p>
              <div className="mt-5 space-y-2">
                <div className="h-2 rounded-full bg-muted" />
                <div className="h-2 w-11/12 rounded-full bg-muted" />
                <div className="h-2 w-2/3 rounded-full bg-muted" />
              </div>
              <div className="mt-5 flex flex-wrap gap-1.5 font-mono text-[11px] text-muted-foreground">
                {["analisis sentimen", "naive bayes", "text mining"].map((k) => (
                  <span key={k} className="rounded-sm border border-border px-1.5 py-0.5">
                    {k}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section id="cara-kerja" className="border-y border-border bg-card">
          <div className="mx-auto max-w-6xl px-5 py-16">
            <h2 className="text-3xl font-medium">Tiga hal yang dikerjakan ArsipKu</h2>
            <div className="mt-10 grid gap-10 md:grid-cols-3">
              {features.map((f, i) => (
                <div key={f.name} className="border-t-2 border-primary pt-5">
                  <div className="flex items-center justify-between">
                    <f.icon className="size-6 text-primary" />
                    <span className="font-mono text-xs text-muted-foreground">0{i + 1}</span>
                  </div>
                  <h3 className="mt-4 text-xl font-medium">{f.name}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{f.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-5 py-16">
          <div className="grid gap-8 md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] md:items-start">
            <div>
              <FolderTree className="size-6 text-primary" />
              <h2 className="mt-4 text-3xl font-medium">Kategori yang sudah siap</h2>
              <p className="mt-3 text-muted-foreground">
                Dokumen dikelompokkan ke kategori akademik yang umum dipakai di kampus.
              </p>
            </div>
            <ul className="grid grid-cols-2 gap-x-8 font-display text-xl">
              {categories.map((c) => (
                <li key={c} className="border-b border-border py-3">
                  {c}
                </li>
              ))}
            </ul>
          </div>
        </section>
      </main>

      <footer className="border-t border-border">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-6 text-sm text-muted-foreground">
          <AppLogo className="text-foreground" />
          <span>Sistem pengelolaan, pencarian, dan klasifikasi dokumen digital.</span>
        </div>
      </footer>
    </div>
  );
}
