import Link from "next/link";
import { WifiOff } from "lucide-react";

export default function OfflinePage() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-3 px-6 text-center">
      <WifiOff className="size-10 text-muted-foreground" aria-hidden />
      <h1 className="text-lg font-semibold">Anda sedang offline</h1>
      <p className="max-w-sm text-sm text-muted-foreground">Halaman ini membutuhkan koneksi internet. Periksa koneksi lalu coba lagi.</p>
      <Link href="/dashboard" className="text-primary hover:underline">
        Coba lagi
      </Link>
    </div>
  );
}
