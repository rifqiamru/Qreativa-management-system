"use client";
import { Button } from "@/components/ui/button";
import { ErrorState } from "@/components/ui/states";

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <ErrorState
      title="Terjadi kesalahan"
      message={error.digest ? `Halaman gagal dimuat (kode ${error.digest}). Coba muat ulang.` : "Halaman gagal dimuat. Coba muat ulang."}
      action={
        <Button variant="outline" size="sm" onClick={() => reset()}>
          Coba lagi
        </Button>
      }
    />
  );
}
