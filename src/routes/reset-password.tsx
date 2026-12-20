import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";

import { AppLogo } from "@/components/app-logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";

const title = "Kata sandi baru — ArsipKu";
const description = "Buat kata sandi baru untuk akun ArsipKu Anda.";

export const Route = createFileRoute("/reset-password")({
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
  component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate();
  const [recovery, setRecovery] = useState(false);
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (window.location.hash.includes("type=recovery")) setRecovery(true);
    const { data } = supabase.auth.onAuthStateChange((event) => {
      if (event === "PASSWORD_RECOVERY") setRecovery(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (password.length < 8) {
      toast.error("Kata sandi minimal 8 karakter.");
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) {
      toast.error("Kata sandi gagal diubah. Minta tautan baru lalu coba lagi.");
      return;
    }
    toast.success("Kata sandi berhasil diubah.");
    void navigate({ to: "/dashboard" });
  };

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="mx-auto w-full max-w-6xl px-5 py-5">
        <Link to="/" aria-label="ArsipKu, beranda">
          <AppLogo />
        </Link>
      </header>
      <main className="flex flex-1 items-start justify-center px-5 pt-8 pb-16">
        <div className="w-full max-w-sm rounded-md border border-border bg-card p-7 shadow-card">
          <h1 className="text-3xl font-medium">Kata sandi baru</h1>
          {recovery ? (
            <form onSubmit={onSubmit} className="mt-6 grid gap-4" noValidate>
              <div className="grid gap-2">
                <Label htmlFor="new-password">Kata sandi baru</Label>
                <Input
                  id="new-password"
                  type="password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
              <Button type="submit" disabled={busy}>
                Simpan kata sandi
              </Button>
            </form>
          ) : (
            <>
              <p className="mt-3 text-sm text-muted-foreground">
                Buka halaman ini dari tautan di email pengaturan ulang kata sandi.
              </p>
              <Button asChild variant="outline" className="mt-6">
                <Link to="/auth">Ke halaman masuk</Link>
              </Button>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
