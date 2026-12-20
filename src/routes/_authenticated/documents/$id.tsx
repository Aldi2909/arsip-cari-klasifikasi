import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, Download, Pencil, Sparkles, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

import { MetadataFields } from "@/components/metadata-form";
import { RouteError, RouteNotFound } from "@/components/route-states";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { supabase } from "@/integrations/supabase/client";
import { parseDraft, type MetadataDraft } from "@/lib/document-schema";
import { categoriesQuery, documentQuery } from "@/lib/documents";
import { categoryCode, formatBytes, formatDate } from "@/lib/format";

export const Route = createFileRoute("/_authenticated/documents/$id")({
  head: () => ({
    meta: [
      { title: "Detail dokumen — ArsipKu" },
      { name: "description", content: "Metadata, ringkasan, dan berkas dokumen di ArsipKu." },
      { name: "robots", content: "noindex" },
      { property: "og:title", content: "Detail dokumen — ArsipKu" },
      { property: "og:description", content: "Metadata, ringkasan, dan berkas dokumen di ArsipKu." },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: async ({ context, params }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(documentQuery(params.id)),
      context.queryClient.ensureQueryData(categoriesQuery),
    ]);
  },
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: DocumentPage,
});

function DocumentPage() {
  const { id } = Route.useParams();
  const { userId } = Route.useRouteContext();
  const navigate = Route.useNavigate();
  const queryClient = useQueryClient();
  const { data: doc } = useSuspenseQuery(documentQuery(id));
  const { data: categories } = useSuspenseQuery(categoriesQuery);

  const isOwner = doc.owner_id === userId;
  const categoryName = doc.category?.name ?? "Tanpa kategori";
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<MetadataDraft | null>(null);

  const openEdit = () => {
    setDraft({
      title: doc.title,
      author: doc.author,
      year: doc.year?.toString() ?? "",
      categoryId: doc.category_id,
      summary: doc.summary,
      keywords: doc.keywords.join(", "),
    });
    setEditing(true);
  };

  const download = useMutation({
    mutationFn: async () => {
      const { data, error } = await supabase.storage
        .from("documents")
        .createSignedUrl(doc.file_path, 60, { download: doc.file_name });
      if (error) throw error;
      return data.signedUrl;
    },
    onSuccess: (url) => {
      const a = document.createElement("a");
      a.href = url;
      a.download = doc.file_name;
      a.rel = "noopener";
      document.body.appendChild(a);
      a.click();
      a.remove();
    },
    onError: () => toast.error("Berkas gagal diunduh. Coba lagi."),
  });

  const save = useMutation({
    mutationFn: async (value: MetadataDraft) => {
      const parsed = parseDraft(value);
      if (!parsed.ok) throw new Error(parsed.error);
      const { error } = await supabase
        .from("documents")
        .update({
          title: parsed.data.title,
          author: parsed.data.author,
          year: parsed.data.year,
          category_id: parsed.data.categoryId,
          summary: parsed.data.summary,
          keywords: parsed.data.keywords,
        })
        .eq("id", doc.id);
      if (error) throw new Error("Perubahan gagal disimpan. Coba lagi.");
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["documents"] }),
        queryClient.invalidateQueries({ queryKey: ["categories"] }),
      ]);
      setEditing(false);
      toast.success("Perubahan disimpan.");
    },
    onError: (err) => toast.error(err.message),
  });

  const remove = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("documents").delete().eq("id", doc.id);
      if (error) throw error;
      await supabase.storage.from("documents").remove([doc.file_path]);
    },
    onSuccess: async () => {
      toast.success("Dokumen dihapus.");
      await navigate({ to: "/documents" });
      queryClient.removeQueries({ queryKey: ["documents", "detail", doc.id] });
      void queryClient.invalidateQueries({ queryKey: ["documents", "list"] });
      void queryClient.invalidateQueries({ queryKey: ["categories"] });
    },
    onError: () => toast.error("Dokumen gagal dihapus. Coba lagi."),
  });

  return (
    <article className="mx-auto max-w-3xl">
      <Link
        to="/documents"
        className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="size-4" />
        Semua dokumen
      </Link>

      <header className="mt-6 border-b border-border pb-8">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2 font-mono text-xs text-muted-foreground">
          <span>
            <span className="font-medium text-primary">{categoryCode(categoryName)}</span> ·{" "}
            {doc.year ?? "tahun tidak dicantumkan"}
          </span>
          <Link
            to="/documents"
            search={{ cat: doc.category_id }}
            className="rounded-sm border border-border bg-card px-1.5 py-0.5 text-foreground hover:bg-accent"
          >
            {categoryName}
          </Link>
          {doc.ai_category_id ? (
            <span className="inline-flex items-center gap-1 rounded-sm bg-highlight px-1.5 py-0.5 text-highlight-foreground">
              <Sparkles className="size-3" />
              {doc.ai_category_id === doc.category_id ? "Kategori dari AI" : "Kategori diubah manual"}
            </span>
          ) : null}
        </div>
        <h1 className="mt-4 text-4xl leading-tight font-medium">{doc.title}</h1>
        <p className="mt-3 text-muted-foreground">{doc.author || "Penulis tidak dicantumkan"}</p>

        <div className="mt-6 flex flex-wrap gap-2">
          <Button onClick={() => download.mutate()} disabled={download.isPending}>
            <Download className="size-4" />
            Unduh berkas
          </Button>
          {isOwner ? (
            <>
              <Button variant="outline" onClick={openEdit}>
                <Pencil className="size-4" />
                Ubah
              </Button>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="ghost" className="text-destructive hover:text-destructive">
                    <Trash2 className="size-4" />
                    Hapus
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Hapus dokumen ini?</AlertDialogTitle>
                    <AlertDialogDescription>
                      Dokumen dan berkasnya akan dihapus permanen dan tidak bisa dikembalikan.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Batal</AlertDialogCancel>
                    <AlertDialogAction onClick={() => remove.mutate()}>Ya, hapus</AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </>
          ) : null}
        </div>
      </header>

      <section className="py-8">
        <h2 className="text-xl font-medium">Ringkasan</h2>
        <p className="mt-3 leading-relaxed whitespace-pre-line text-foreground/90">
          {doc.summary || "Belum ada ringkasan."}
        </p>
        {doc.keywords.length > 0 ? (
          <div className="mt-6 flex flex-wrap gap-1.5">
            {doc.keywords.map((k) => (
              <Link
                key={k}
                to="/documents"
                search={{ q: k }}
                className="rounded-sm border border-border bg-card px-2 py-1 font-mono text-xs text-muted-foreground hover:bg-accent hover:text-foreground"
              >
                {k}
              </Link>
            ))}
          </div>
        ) : null}
      </section>

      <dl className="grid gap-px overflow-hidden rounded-md border border-border bg-border text-sm sm:grid-cols-3">
        {[
          { label: "Berkas", value: doc.file_name },
          { label: "Ukuran", value: formatBytes(doc.file_size) },
          { label: "Diunggah", value: `${formatDate(doc.created_at)}${isOwner ? " oleh Anda" : ""}` },
        ].map((item) => (
          <div key={item.label} className="min-w-0 bg-card p-4">
            <dt className="text-xs text-muted-foreground">{item.label}</dt>
            <dd className="mt-1 truncate font-medium" title={item.value}>
              {item.value}
            </dd>
          </div>
        ))}
      </dl>

      <Dialog open={editing} onOpenChange={setEditing}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
          <DialogHeader>
            <DialogTitle>Ubah dokumen</DialogTitle>
            <DialogDescription>Perbarui metadata dan kategori dokumen ini.</DialogDescription>
          </DialogHeader>
          {draft ? (
            <MetadataFields
              value={draft}
              onChange={setDraft}
              categories={categories}
              aiCategoryId={doc.ai_category_id}
              disabled={save.isPending}
            />
          ) : null}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(false)}>
              Batal
            </Button>
            <Button disabled={save.isPending || !draft} onClick={() => draft && save.mutate(draft)}>
              Simpan perubahan
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </article>
  );
}
