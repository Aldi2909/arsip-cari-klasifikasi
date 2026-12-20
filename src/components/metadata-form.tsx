import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { MetadataDraft } from "@/lib/document-schema";

type Category = { id: string; name: string };

export function MetadataFields({
  value,
  onChange,
  categories,
  aiCategoryId,
  disabled = false,
}: {
  value: MetadataDraft;
  onChange: (next: MetadataDraft) => void;
  categories: Category[];
  aiCategoryId?: string | null;
  disabled?: boolean;
}) {
  const set = (patch: Partial<MetadataDraft>) => onChange({ ...value, ...patch });
  const aiName = aiCategoryId ? categories.find((c) => c.id === aiCategoryId)?.name : undefined;

  return (
    <div className="grid gap-5">
      <div className="grid gap-2">
        <Label htmlFor="doc-title">Judul</Label>
        <Input
          id="doc-title"
          value={value.title}
          maxLength={300}
          disabled={disabled}
          onChange={(e) => set({ title: e.target.value })}
        />
      </div>
      <div className="grid gap-5 sm:grid-cols-[minmax(0,1fr)_8rem]">
        <div className="grid gap-2">
          <Label htmlFor="doc-author">Penulis</Label>
          <Input
            id="doc-author"
            value={value.author}
            maxLength={200}
            disabled={disabled}
            onChange={(e) => set({ author: e.target.value })}
          />
        </div>
        <div className="grid gap-2">
          <Label htmlFor="doc-year">Tahun</Label>
          <Input
            id="doc-year"
            inputMode="numeric"
            value={value.year}
            maxLength={4}
            disabled={disabled}
            onChange={(e) => set({ year: e.target.value.replace(/\D/g, "") })}
          />
        </div>
      </div>
      <div className="grid gap-2">
        <Label htmlFor="doc-category">Kategori</Label>
        <Select
          value={value.categoryId}
          disabled={disabled}
          onValueChange={(categoryId) => set({ categoryId })}
        >
          <SelectTrigger id="doc-category">
            <SelectValue placeholder="Pilih kategori" />
          </SelectTrigger>
          <SelectContent>
            {categories.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {aiName ? (
          <p className="text-xs text-muted-foreground">
            Usulan AI: <span className="font-medium text-foreground">{aiName}</span>
            {value.categoryId === aiCategoryId ? "" : " — Anda memilih kategori lain."}
          </p>
        ) : null}
      </div>
      <div className="grid gap-2">
        <Label htmlFor="doc-summary">Ringkasan</Label>
        <Textarea
          id="doc-summary"
          rows={4}
          value={value.summary}
          maxLength={3000}
          disabled={disabled}
          onChange={(e) => set({ summary: e.target.value })}
        />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="doc-keywords">Kata kunci</Label>
        <Input
          id="doc-keywords"
          value={value.keywords}
          placeholder="pisahkan dengan koma"
          disabled={disabled}
          onChange={(e) => set({ keywords: e.target.value })}
        />
      </div>
    </div>
  );
}
