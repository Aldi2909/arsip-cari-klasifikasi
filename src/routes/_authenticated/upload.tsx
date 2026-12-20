import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { FileText, Loader2, Sparkles, UploadCloud } from "lucide-react";
import { useRef, useState } from "react";
import { toast } from "sonner";

import { MetadataFields } from "@/components/metadata-form";
import { RouteError, RouteNotFound } from "@/components/route-states";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { classifyDocument } from "@/lib/classify.functions";
import { emptyDraft, MAX_FILE_BYTES, parseDraft, type MetadataDraft } from "@/lib/document-schema";
import { categoriesQuery } from "@/lib/documents";
import { extractText } from "@/lib/extract-text";
import { formatBytes } from "@/lib/format";

const title = "Unggah dokumen — ArsipKu";
const description = "Unggah dokumen akademik; AI membaca isinya dan mengusulkan kategori serta metadata.";

export const Route = createFileRoute("/_authenticated/upload")({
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
  loader: ({ context }) => context.queryClient.ensureQueryData(categoriesQuery),
  errorComponent: RouteError,
  notFoundComponent: RouteNotFound,
  component: UploadPage,
});

type Stage = "idle" | "reading" | "classifying" | "review";

const ACCEPT = ".pdf,.docx,.doc,.txt,.md,.csv,.xlsx,.xls,.pptx,.ppt,.jpg,.jpeg,.png";

function titleFromFileName(name: string): string {
  return name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim();
}

function UploadPage() {
  const { userId } = Route.useRouteContext();
  const navigate = Route.useNavigate();
  const queryClient = useQueryClient();
  const classify = useServerFn(classifyDocument);
  const { data: categories } = useSuspenseQuery(categoriesQuery);

  const inputRef = useRef<HTMLInputElement>(null);
  const runRef = useRef(0);
  const [stage, setStage] = useState<Stage>("idle");
  const [file, setFile] = useState<File | null>(null);
  const [contentText, setContentText] = useState("");
  const [aiCategoryId, setAiCategoryId] = useState<string | null>(null);
  const [aiNote, setAiNote] = useState<string | null>(null);
  const [draft, setDraft] = useState<MetadataDraft>(emptyDraft);
  const [dragging, setDragging] = useState(false);

  const reset = () => {
    runRef.current += 1;
    setStage("idle");
    setFile(null);
    setContentText("");
    setAiCategoryId(null);
    setAiNote(null);
    setDraft(emptyDraft);
    if (inputRef.current) inputRef.current.value = "";
  };

  const onFile = async (picked: File) => {
    if (picked.size > MAX_FILE_BYTES) {
      toast.error(`Ukuran berkas maksimal ${formatBytes(MAX_FILE_BYTES)}.`);
      return;
    }
    if (picked.size === 0) {
      toast.error("Berkas kosong.");
      return;
    }
    const run = ++runRef.current;
    setFile(picked);
    setAiCategoryId(null);
    setAiNote(null);
    setStage("reading");

    let text = "";
    try {
      text = await extractText(picked);
    } catch (err) {
      console.error("extractText failed", err);
    }
    if (run !== runRef.current) return;
    setContentText(text);
    setStage("classifying");

    const fallback: MetadataDraft = { ...emptyDraft, title: titleFromFileName(picked.name) };
    try {
      const result = await classify({ data: { fileName: picked.name, text: text.slice(0, 12_000) } });
      if (run !== runRef.current) return;
      if (result.ok) {
        setAiCategoryId(result.categoryId);
        setDraft({
          title: result.title || fallback.title,
          author: result.author,
          year: result.year?.toString() ?? "",
          categoryId: result.categoryId,
          summary: result.summary,
          keywords: result.keywords.join(", "),
        });
        setAiNote(
          text
            ? "AI sudah membaca dokumen dan mengisi usulan di bawah. Periksa lalu ubah bila perlu."
            : "Isi berkas ini tidak dapat dibaca sebagai teks, jadi usulan AI hanya berdasarkan nama berkas.",
        );
      } else {
        setDraft(fallback);
        setAiNote(result.error);
      }
    } catch (err) {
      console.error("classify failed", err);
      if (run !== runRef.current) return;
      setDraft(fallback);
      setAiNote("Klasifikasi otomatis gagal. Isi kategori secara manual.");
    }
    setStage("review");
  };

  const save = useMutation({
    mutationFn: async () => {
      if (!file) throw new Error("Pilih berkas terlebih dahulu.");
      const parsed = parseDraft(draft);
      if (!parsed.ok) throw new Error(parsed.error);

      const ext = /\.([A-Za-z0-9]{1,8})$/.exec(file.name)?.[1]?.toLowerCase();
      const path = `${userId}/${crypto.randomUUID()}${ext ? `.${ext}` : ""}`;
      const upload = await supabase.storage
        .from("documents")
        .upload(path, file, { contentType: file.type || "application/octet-stream" });
      if (upload.error) throw new Error("Berkas gagal diunggah. Coba lagi.");

      const { data, error } = await supabase
        .from("documents")
        .insert({
          title: parsed.data.title,
          author: parsed.data.author,
          year: parsed.data.year,
          category_id: parsed.data.categoryId,
          ai_category_id: aiCategoryId,
          summary: parsed.data.summary,
          keywords: parsed.data.keywords,
          content_text: contentText,
          file_path: path,
          file_name: file.name.slice(0, 255),
          file_size: file.size,
          mime_type: file.type,
        })
        .select("id")
        .single();
      if (error) {
        await supabase.storage.from("documents").remove([path]);
        throw new Error("Dokumen gagal disimpan. Coba lagi.");
      }
      return data.id;
    },
    onSuccess: async (id) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ["documents"] }),
        queryClient.invalidateQueries({ queryKey: ["categories"] }),
      ]);
      toast.success("Dokumen tersimpan.");
      await navigate({ to: "/documents/$id", params: { id } });
    },
    onError: (err) => toast.error(err.message),
  });

  const busy = stage === "reading" || stage === "classifying";

  return (
    <div className="mx-auto max-w-2xl">
      <p className="font-mono text-xs tracking-widest text-muted-foreground uppercase">Unggah</p>
      <h1 className="mt-2 text-4xl font-medium">Tambah dokumen</h1>
      <p className="mt-3 text-muted-foreground">
        Pilih berkas, lalu AI membaca isinya dan mengusulkan kategori, judul, ringkasan, dan kata kunci.
      </p>

      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT}
        className="sr-only"
        aria-label="Pilih berkas dokumen"
        onChange={(e) => {
          const picked = e.target.files?.[0];
          if (picked) void onFile(picked);
        }}
      />

      {file ? (
        <div className="mt-8 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-4 rounded-md border border-border bg-card p-4">
          <FileText className="size-8 text-primary" />
          <div className="min-w-0">
            <p className="truncate font-medium">{file.name}</p>
            <p className="text-sm text-muted-foreground">{formatBytes(file.size)}</p>
          </div>
          <Button variant="outline" size="sm" onClick={reset} disabled={save.isPending}>
            Ganti berkas
          </Button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            const dropped = e.dataTransfer.files[0];
            if (dropped) void onFile(dropped);
          }}
          className={`mt-8 flex w-full flex-col items-center rounded-md border-2 border-dashed px-6 py-14 text-center transition-colors ${
            dragging ? "border-primary bg-accent" : "border-input bg-card hover:border-primary"
          }`}
        >
          <UploadCloud className="size-9 text-primary" />
          <span className="mt-4 font-display text-2xl">Tarik berkas ke sini atau klik untuk memilih</span>
          <span className="mt-2 text-sm text-muted-foreground">
            PDF, Word (.docx), atau teks dibaca otomatis. Maksimal {formatBytes(MAX_FILE_BYTES)}.
          </span>
        </button>
      )}

      {busy ? (
        <div role="status" className="mt-6 flex items-center gap-3 rounded-md border border-border bg-accent p-4 text-sm">
          <Loader2 className="size-4 shrink-0 animate-spin motion-reduce:animate-none" />
          {stage === "reading" ? "Membaca isi dokumen…" : "AI sedang mengklasifikasikan dokumen…"}
        </div>
      ) : null}

      {stage === "review" ? (
        <form
          className="mt-6 grid gap-6"
          onSubmit={(e) => {
            e.preventDefault();
            save.mutate();
          }}
          noValidate
        >
          {aiNote ? (
            <p role="status" className="flex items-start gap-2 rounded-md border border-border bg-accent p-4 text-sm">
              <Sparkles className="mt-0.5 size-4 shrink-0 text-primary" />
              {aiNote}
            </p>
          ) : null}
          <div className="rounded-md border border-border bg-card p-5 sm:p-6">
            <MetadataFields
              value={draft}
              onChange={setDraft}
              categories={categories}
              aiCategoryId={aiCategoryId}
              disabled={save.isPending}
            />
          </div>
          <div className="flex flex-wrap justify-end gap-2">
            <Button type="button" variant="ghost" onClick={reset} disabled={save.isPending}>
              Batal
            </Button>
            <Button type="submit" disabled={save.isPending}>
              {save.isPending ? "Menyimpan…" : "Simpan dokumen"}
            </Button>
          </div>
        </form>
      ) : null}
    </div>
  );
}
