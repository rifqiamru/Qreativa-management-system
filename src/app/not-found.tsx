import Link from "next/link";
import { FileQuestion } from "lucide-react";

export default function NotFound() {
  return (
    <div className="flex min-h-[60dvh] flex-col items-center justify-center gap-3 px-6 text-center">
      <FileQuestion className="size-10 text-muted-foreground" aria-hidden />
      <h1 className="text-lg font-semibold">Halaman atau data tidak ditemukan</h1>
      <p className="text-sm text-muted-foreground">Data mungkin sudah dihapus atau Anda tidak memiliki akses.</p>
      <Link href="/dashboard" className="text-primary hover:underline">
        Kembali ke dashboard
      </Link>
    </div>
  );
}
