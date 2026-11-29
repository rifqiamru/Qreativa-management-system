import type { Metadata } from "next";
import Link from "next/link";
import { Card, CardContent } from "@/components/ui/card";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { RegisterOwnerForm } from "@/features/auth/components/register-form";

export const metadata: Metadata = { title: "Setup Owner" };

export default async function RegisterPage() {
  const supabase = await createSupabaseServerClient();
  const { data: open } = await supabase.rpc("setup_required");
  if (open !== true) {
    return (
      <Card>
        <CardContent className="space-y-3 py-8 text-center">
          <p className="font-semibold">Pendaftaran ditutup</p>
          <p className="text-sm text-muted-foreground">QMS adalah sistem internal. Akun baru dibuat melalui undangan dari Owner atau Admin.</p>
          <Link href="/login" className="text-sm text-primary hover:underline">
            Kembali ke halaman masuk
          </Link>
        </CardContent>
      </Card>
    );
  }
  return <RegisterOwnerForm />;
}
