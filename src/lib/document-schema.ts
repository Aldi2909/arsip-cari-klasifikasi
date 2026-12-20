import { z } from "zod";

export const MAX_FILE_BYTES = 20 * 1024 * 1024;
export const MAX_CONTENT_CHARS = 100_000;

export type MetadataDraft = {
  title: string;
  author: string;
  year: string;
  categoryId: string;
  summary: string;
  keywords: string;
};

export const emptyDraft: MetadataDraft = {
  title: "",
  author: "",
  year: "",
  categoryId: "",
  summary: "",
  keywords: "",
};

const metadataSchema = z.object({
  title: z.string().trim().min(1, "Judul wajib diisi.").max(300, "Judul maksimal 300 karakter."),
  author: z.string().trim().max(200, "Nama penulis maksimal 200 karakter."),
  year: z
    .number()
    .int()
    .min(1900, "Tahun minimal 1900.")
    .max(new Date().getFullYear() + 1, "Tahun tidak boleh di masa depan.")
    .nullable(),
  categoryId: z.string().uuid("Pilih kategori."),
  summary: z.string().trim().max(3000, "Ringkasan maksimal 3000 karakter."),
  keywords: z.array(z.string().max(60)).max(12, "Maksimal 12 kata kunci."),
});

export type Metadata = z.infer<typeof metadataSchema>;

export function splitKeywords(raw: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of raw.split(",")) {
    const k = part.trim();
    if (k && !seen.has(k.toLowerCase())) {
      seen.add(k.toLowerCase());
      out.push(k);
    }
  }
  return out;
}

export function parseDraft(
  draft: MetadataDraft,
): { ok: true; data: Metadata } | { ok: false; error: string } {
  const yearText = draft.year.trim();
  const year = yearText === "" ? null : Number(yearText);
  if (year !== null && !Number.isFinite(year)) return { ok: false, error: "Tahun harus berupa angka." };
  const result = metadataSchema.safeParse({
    title: draft.title,
    author: draft.author,
    year,
    categoryId: draft.categoryId,
    summary: draft.summary,
    keywords: splitKeywords(draft.keywords),
  });
  if (!result.success) {
    return { ok: false, error: result.error.issues[0]?.message ?? "Data tidak valid." };
  }
  return { ok: true, data: result.data };
}
