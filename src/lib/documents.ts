import { queryOptions } from "@tanstack/react-query";
import { notFound } from "@tanstack/react-router";

import { supabase } from "@/integrations/supabase/client";

export const PAGE_SIZE = 10;

export type DocFilters = {
  q: string;
  cat: string | null;
  year: number | null;
  mine: boolean;
  page: number;
};

export const defaultFilters: DocFilters = { q: "", cat: null, year: null, mine: false, page: 1 };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (value: string) => UUID_RE.test(value);

export const categoriesQuery = queryOptions({
  queryKey: ["categories"],
  queryFn: async () => {
    const { data, error } = await supabase.rpc("category_stats");
    if (error) throw error;
    return data ?? [];
  },
});

export const documentsQuery = (f: DocFilters) =>
  queryOptions({
    queryKey: ["documents", "list", f],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("search_documents", {
        q: f.q,
        only_mine: f.mine,
        lim: PAGE_SIZE,
        off: (f.page - 1) * PAGE_SIZE,
        ...(f.cat ? { cat: f.cat } : {}),
        ...(f.year !== null ? { yr: f.year } : {}),
      });
      if (error) throw error;
      const rows = data ?? [];
      return { rows, total: Number(rows[0]?.total ?? 0) };
    },
  });

export type DocumentListRow = Awaited<
  ReturnType<NonNullable<ReturnType<typeof documentsQuery>["queryFn"]>>
>["rows"][number];

export const documentQuery = (id: string) =>
  queryOptions({
    queryKey: ["documents", "detail", id],
    queryFn: async () => {
      if (!isUuid(id)) throw notFound();
      const { data, error } = await supabase
        .from("documents")
        .select(
          "id, title, author, year, summary, keywords, category_id, ai_category_id, file_path, file_name, file_size, mime_type, owner_id, created_at, category:categories!documents_category_id_fkey(name)",
        )
        .eq("id", id)
        .maybeSingle();
      if (error) throw error;
      if (!data) throw notFound();
      return data;
    },
  });
