import type { Metadata } from "next";
import { Suspense } from "react";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { LoginForm } from "@/features/auth/components/login-form";

export const metadata: Metadata = { title: "Masuk" };

export default async function LoginPage() {
  const supabase = await createSupabaseServerClient();
  const { data } = await supabase.rpc("setup_required");
  return (
    <Suspense>
      <LoginForm setupRequired={data === true} />
    </Suspense>
  );
}
