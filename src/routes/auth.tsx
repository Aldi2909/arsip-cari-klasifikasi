import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { z } from "zod";

import { AppLogo } from "@/components/app-logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { POST_LOGIN_FLAG, useAuth } from "@/hooks/use-auth";
import { lovable } from "@/integrations/lovable/index";
import { supabase } from "@/integrations/supabase/client";

const title = "Masuk — ArsipKu";
const description = "Masuk atau daftar untuk mengelola dan mencari dokumen akademik di ArsipKu.";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AuthPage,
});

type Mode = "signin" | "signup" | "forgot";

const emailSchema = z.string().trim().email("Alamat email tidak valid.").max(255);
const passwordSchema = z.string().min(8, "Kata sandi minimal 8 karakter.").max(72);

function GoogleLogo() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" aria-hidden="true" className="size-[18px]">
      <path
        fill="#4285F4"
        d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

function AuthPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [mode, setMode] = useState<Mode>("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    if (user) void navigate({ to: "/dashboard" });
  }, [user, navigate]);

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setNotice(null);
    const parsedEmail = emailSchema.safeParse(email);
    if (!parsedEmail.success) {
      toast.error(parsedEmail.error.issues[0]?.message ?? "Alamat email tidak valid.");
      return;
    }
    if (mode !== "forgot") {
      const parsedPassword = passwordSchema.safeParse(password);
      if (!parsedPassword.success) {
        toast.error(parsedPassword.error.issues[0]?.message ?? "Kata sandi tidak valid.");
        return;
      }
    }

    setBusy(true);
    try {
      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({ email: parsedEmail.data, password });
        if (error) {
          toast.error(
            error.message.toLowerCase().includes("confirm")
              ? "Email belum dikonfirmasi. Buka tautan di email Anda terlebih dahulu."
              : "Email atau kata sandi salah.",
          );
        }
      } else if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email: parsedEmail.data,
          password,
          options: { emailRedirectTo: window.location.origin },
        });
        if (error) {
          toast.error("Pendaftaran gagal. Periksa email dan kata sandi Anda, lalu coba lagi.");
        } else if (!data.session) {
          window.sessionStorage.setItem(POST_LOGIN_FLAG, "1");
          setNotice("Akun dibuat. Buka email Anda dan klik tautan konfirmasi untuk mulai masuk.");
        }
      } else {
        const { error } = await supabase.auth.resetPasswordForEmail(parsedEmail.data, {
          redirectTo: `${window.location.origin}/reset-password`,
        });
        if (error) toast.error("Email pengaturan ulang gagal dikirim. Coba lagi nanti.");
        else setNotice("Jika email terdaftar, tautan untuk mengatur ulang kata sandi sudah dikirim.");
      }
    } finally {
      setBusy(false);
    }
  };

  const onProvider = async (provider: "google" | "lovable") => {
    window.sessionStorage.setItem(POST_LOGIN_FLAG, "1");
    const result = await lovable.auth.signInWithOAuth(provider, {
      redirect_uri: window.location.origin,
    });
    if (result.error) {
      window.sessionStorage.removeItem(POST_LOGIN_FLAG);
      toast.error("Masuk gagal. Silakan coba lagi.");
    }
  };

  const heading =
    mode === "signin" ? "Masuk ke arsip" : mode === "signup" ? "Buat akun" : "Atur ulang kata sandi";

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="mx-auto w-full max-w-6xl px-5 py-5">
        <Link to="/" aria-label="ArsipKu, beranda">
          <AppLogo />
        </Link>
      </header>
      <main className="flex flex-1 items-start justify-center px-5 pt-8 pb-16">
        <div className="w-full max-w-sm rounded-md border border-border bg-card p-7 shadow-card">
          <h1 className="text-3xl font-medium">{heading}</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {mode === "forgot"
              ? "Masukkan email Anda, kami kirimkan tautan untuk membuat kata sandi baru."
              : "Gunakan email kampus atau akun yang sudah Anda miliki."}
          </p>

          {notice ? (
            <p role="status" className="mt-5 rounded-md border border-border bg-accent px-3 py-2 text-sm">
              {notice}
            </p>
          ) : null}

          <form onSubmit={onSubmit} className="mt-6 grid gap-4" noValidate>
            <div className="grid gap-2">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            {mode !== "forgot" ? (
              <div className="grid gap-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="password">Kata sandi</Label>
                  {mode === "signin" ? (
                    <button
                      type="button"
                      className="text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground"
                      onClick={() => {
                        setMode("forgot");
                        setNotice(null);
                      }}
                    >
                      Lupa kata sandi?
                    </button>
                  ) : null}
                </div>
                <Input
                  id="password"
                  type="password"
                  autoComplete={mode === "signup" ? "new-password" : "current-password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
            ) : null}
            <Button type="submit" disabled={busy}>
              {mode === "signin" ? "Masuk" : mode === "signup" ? "Daftar" : "Kirim tautan"}
            </Button>
          </form>

          {mode !== "forgot" ? (
            <>
              <div className="my-6 flex items-center gap-3 text-xs text-muted-foreground">
                <span className="h-px flex-1 bg-border" />
                atau
                <span className="h-px flex-1 bg-border" />
              </div>
              <div className="grid gap-3">
                <Button
                  type="button"
                  variant="outline"
                  className="h-10 gap-2.5 border-(--google-border) bg-(--google-bg) px-3 text-sm font-medium text-(--google-text) hover:bg-(--google-bg) hover:text-(--google-text) hover:opacity-90"
                  onClick={() => void onProvider("google")}
                >
                  <GoogleLogo />
                  Lanjutkan dengan Google
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="h-10 gap-2.5 px-3 text-sm font-medium"
                  onClick={() => void onProvider("lovable")}
                >
                  <LovableMark className="size-[18px]" />
                  Lanjutkan dengan Lovable
                </Button>
              </div>
            </>
          ) : null}

          <p className="mt-6 text-center text-sm text-muted-foreground">
            {mode === "signin" ? "Belum punya akun? " : "Sudah punya akun? "}
            <button
              type="button"
              className="font-medium text-foreground underline underline-offset-4"
              onClick={() => {
                setMode(mode === "signin" ? "signup" : "signin");
                setNotice(null);
              }}
            >
              {mode === "signin" ? "Daftar" : "Masuk"}
            </button>
          </p>
        </div>
      </main>
    </div>
  );
}
