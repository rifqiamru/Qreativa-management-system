import { Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getSession } from "@/lib/auth/session";
import { redirect } from "next/navigation";

export default async function PendingPage() {
  const session = await getSession();
  if (!session) redirect("/login");
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-3 px-6 text-center">
      <Clock className="size-10 text-warning" aria-hidden />
      <h1 className="text-lg font-semibold">{session.isActive ? "Akun belum memiliki akses" : "Akun dinonaktifkan"}</h1>
      <p className="max-w-md text-sm text-muted-foreground">
        {session.isActive
          ? "Anda sudah masuk sebagai " + session.email + ", tetapi belum diberi role. Hubungi Owner atau Admin untuk mengatur hak akses Anda."
          : "Akun Anda dinonaktifkan oleh Admin. Hubungi Owner atau Admin bila ini keliru."}
      </p>
      <form action="/auth/signout" method="post">
        <Button type="submit" variant="outline">
          Keluar
        </Button>
      </form>
    </div>
  );
}
