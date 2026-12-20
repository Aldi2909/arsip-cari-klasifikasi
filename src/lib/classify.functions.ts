import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

import { suggestMetadata } from "./classify.server";

const inputSchema = z.object({
  fileName: z.string().trim().min(1).max(300),
  text: z.string().max(12_000),
});

const suggestionSchema = z.object({
  category: z.string(),
  title: z.string(),
  author: z.string(),
  year: z.number().int().nullable(),
  summary: z.string(),
  keywords: z.array(z.string()),
});

export type ClassifyResult =
  | {
      ok: true;
      categoryId: string;
      title: string;
      author: string;
      year: number | null;
      summary: string;
      keywords: string[];
    }
  | { ok: false; error: string };

export const classifyDocument = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => inputSchema.parse(d))
  .handler(async ({ data, context }): Promise<ClassifyResult> => {
    const { data: categories, error } = await context.supabase
      .from("categories")
      .select("id, name, description")
      .order("sort_order");
    if (error || !categories || categories.length === 0) {
      return { ok: false, error: "Daftar kategori tidak dapat dimuat." };
    }

    try {
      const raw = await suggestMetadata({ fileName: data.fileName, text: data.text, categories });
      const parsed = suggestionSchema.parse(JSON.parse(raw));
      const match =
        categories.find((c) => c.name === parsed.category) ??
        categories.find((c) => c.name === "Lainnya") ??
        categories[0];
      if (!match) return { ok: false, error: "Kategori tidak ditemukan." };
      const thisYear = new Date().getFullYear();
      const year = parsed.year !== null && parsed.year >= 1900 && parsed.year <= thisYear + 1 ? parsed.year : null;
      return {
        ok: true,
        categoryId: match.id,
        title: parsed.title.trim().slice(0, 300),
        author: parsed.author.trim().slice(0, 200),
        year,
        summary: parsed.summary.trim().slice(0, 3000),
        keywords: parsed.keywords.map((k) => k.trim().slice(0, 60)).filter(Boolean).slice(0, 12),
      };
    } catch (err) {
      console.error("classifyDocument failed", err);
      const status =
        err != null && typeof err === "object" && "httpStatus" in err ? err.httpStatus : undefined;
      if (status === 402) {
        return { ok: false, error: "Kredit AI habis. Isi kategori secara manual untuk saat ini." };
      }
      if (status === 429) {
        return { ok: false, error: "Layanan AI sedang sibuk. Isi kategori secara manual atau coba lagi nanti." };
      }
      return { ok: false, error: "Klasifikasi otomatis gagal. Isi kategori secara manual." };
    }
  });
