CREATE TABLE public.categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  description text NOT NULL DEFAULT '',
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.categories TO authenticated;
GRANT ALL ON public.categories TO service_role;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Signed-in users can read categories" ON public.categories
  FOR SELECT TO authenticated USING (true);

CREATE TABLE public.documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_id uuid NOT NULL DEFAULT auth.uid(),
  title text NOT NULL,
  author text NOT NULL DEFAULT '',
  year integer,
  summary text NOT NULL DEFAULT '',
  keywords text[] NOT NULL DEFAULT '{}',
  category_id uuid NOT NULL REFERENCES public.categories(id) ON DELETE RESTRICT,
  ai_category_id uuid REFERENCES public.categories(id) ON DELETE SET NULL,
  content_text text NOT NULL DEFAULT '',
  file_path text NOT NULL,
  file_name text NOT NULL,
  file_size bigint NOT NULL DEFAULT 0,
  mime_type text NOT NULL DEFAULT '',
  search tsvector,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX documents_owner_created_idx ON public.documents (owner_id, created_at DESC);
CREATE INDEX documents_category_idx ON public.documents (category_id);
CREATE INDEX documents_ai_category_idx ON public.documents (ai_category_id);
CREATE INDEX documents_created_idx ON public.documents (created_at DESC, id);
CREATE INDEX documents_search_idx ON public.documents USING gin (search);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.documents TO authenticated;
GRANT ALL ON public.documents TO service_role;
ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Signed-in users can read documents" ON public.documents
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "Users add their own documents" ON public.documents
  FOR INSERT TO authenticated WITH CHECK (owner_id = (select auth.uid()));
CREATE POLICY "Owners update their documents" ON public.documents
  FOR UPDATE TO authenticated USING (owner_id = (select auth.uid())) WITH CHECK (owner_id = (select auth.uid()));
CREATE POLICY "Owners delete their documents" ON public.documents
  FOR DELETE TO authenticated USING (owner_id = (select auth.uid()));

CREATE OR REPLACE FUNCTION public.documents_before_write()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at := now();
  NEW.search :=
    setweight(to_tsvector('simple', coalesce(NEW.title, '')), 'A') ||
    setweight(to_tsvector('simple', coalesce(NEW.author, '') || ' ' || array_to_string(NEW.keywords, ' ')), 'B') ||
    setweight(to_tsvector('simple', coalesce(NEW.summary, '')), 'C') ||
    setweight(to_tsvector('simple', left(coalesce(NEW.content_text, ''), 200000)), 'D');
  RETURN NEW;
END;
$$;
CREATE TRIGGER documents_before_write
  BEFORE INSERT OR UPDATE ON public.documents
  FOR EACH ROW EXECUTE FUNCTION public.documents_before_write();

CREATE OR REPLACE FUNCTION public.search_documents(
  q text DEFAULT '',
  cat uuid DEFAULT NULL,
  yr integer DEFAULT NULL,
  only_mine boolean DEFAULT false,
  lim integer DEFAULT 12,
  off integer DEFAULT 0
)
RETURNS TABLE (
  id uuid,
  title text,
  author text,
  year integer,
  summary text,
  keywords text[],
  category_id uuid,
  category_name text,
  file_name text,
  file_size bigint,
  owner_id uuid,
  created_at timestamptz,
  total bigint
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  WITH term AS (
    SELECT btrim(coalesce(q, '')) AS t,
           '%' || replace(replace(replace(btrim(coalesce(q, '')), '\', '\\'), '%', '\%'), '_', '\_') || '%' AS pat
  )
  SELECT d.id, d.title, d.author, d.year, d.summary, d.keywords, d.category_id, c.name,
         d.file_name, d.file_size, d.owner_id, d.created_at,
         count(*) OVER () AS total
  FROM public.documents d
  JOIN public.categories c ON c.id = d.category_id
  CROSS JOIN term
  WHERE (cat IS NULL OR d.category_id = cat)
    AND (yr IS NULL OR d.year = yr)
    AND (NOT only_mine OR d.owner_id = (select auth.uid()))
    AND (
      term.t = ''
      OR d.search @@ websearch_to_tsquery('simple', term.t)
      OR d.title ILIKE term.pat
      OR d.author ILIKE term.pat
      OR array_to_string(d.keywords, ' ') ILIKE term.pat
    )
  ORDER BY
    CASE WHEN term.t = '' THEN 0 ELSE ts_rank(d.search, websearch_to_tsquery('simple', term.t)) END DESC,
    d.created_at DESC,
    d.id
  LIMIT least(greatest(lim, 1), 50)
  OFFSET greatest(off, 0);
$$;

CREATE OR REPLACE FUNCTION public.category_stats()
RETURNS TABLE (id uuid, name text, description text, doc_count bigint)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  SELECT c.id, c.name, c.description, count(d.id) AS doc_count
  FROM public.categories c
  LEFT JOIN public.documents d ON d.category_id = c.id
  GROUP BY c.id, c.name, c.description, c.sort_order
  ORDER BY c.sort_order, c.name;
$$;

REVOKE EXECUTE ON FUNCTION public.search_documents(text, uuid, integer, boolean, integer, integer) FROM public, anon;
REVOKE EXECUTE ON FUNCTION public.category_stats() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.search_documents(text, uuid, integer, boolean, integer, integer) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.category_stats() TO authenticated, service_role;

CREATE POLICY "Signed-in users can read document files" ON storage.objects
  FOR SELECT TO authenticated USING (bucket_id = 'documents');
CREATE POLICY "Users upload files to their own folder" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'documents' AND (storage.foldername(name))[1] = (select auth.uid())::text);
CREATE POLICY "Users delete files in their own folder" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'documents' AND (storage.foldername(name))[1] = (select auth.uid())::text);

INSERT INTO public.categories (name, description, sort_order) VALUES
  ('Skripsi', 'Tugas akhir jenjang sarjana (S1).', 1),
  ('Tesis', 'Tugas akhir jenjang magister (S2).', 2),
  ('Disertasi', 'Tugas akhir jenjang doktor (S3).', 3),
  ('Jurnal Ilmiah', 'Artikel jurnal, prosiding, dan publikasi ilmiah.', 4),
  ('Makalah', 'Makalah, esai, dan tugas kuliah.', 5),
  ('Laporan Penelitian', 'Laporan penelitian, magang, KKN, dan praktikum.', 6),
  ('Modul Kuliah', 'Modul, diktat, silabus, dan bahan ajar.', 7),
  ('Surat & Administrasi', 'Surat keputusan, surat edaran, dan dokumen administrasi akademik.', 8),
  ('Lainnya', 'Dokumen yang tidak termasuk kategori lain.', 9);