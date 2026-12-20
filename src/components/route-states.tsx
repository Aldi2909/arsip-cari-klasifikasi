import { Link, useRouter, type ErrorComponentProps } from "@tanstack/react-router";

import { Button } from "@/components/ui/button";

export function RouteError({ error, reset }: ErrorComponentProps) {
  const router = useRouter();
  console.error(error);
  return (
    <div className="mx-auto max-w-md py-20 text-center">
      <h1 className="text-2xl font-semibold">Data gagal dimuat</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Periksa koneksi Anda, lalu coba lagi.
      </p>
      <Button
        className="mt-6"
        onClick={() => {
          void router.invalidate();
          reset();
        }}
      >
        Coba lagi
      </Button>
    </div>
  );
}

export function RouteNotFound() {
  return (
    <div className="mx-auto max-w-md py-20 text-center">
      <p className="font-mono text-sm text-muted-foreground">404</p>
      <h1 className="mt-2 text-2xl font-semibold">Dokumen tidak ditemukan</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        Dokumen ini mungkin sudah dihapus oleh pengunggahnya.
      </p>
      <Button asChild className="mt-6">
        <Link to="/documents">Lihat semua dokumen</Link>
      </Button>
    </div>
  );
}
