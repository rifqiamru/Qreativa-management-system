"use server";
import { revalidatePath } from "next/cache";
import { publicEnv } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { requireAction } from "@/lib/auth/session";
import { ActionError } from "@/lib/actions/errors";
import { check, parseInput, runAction, type ActionResult } from "@/lib/actions/result";
import { profileSchema, registerSchema } from "./schemas";

/** First-run only: creates the Owner account. Closed as soon as an Owner exists. */
export async function registerOwnerAction(input: unknown): Promise<ActionResult<{ needsConfirmation: boolean }>> {
  return runAction(async () => {
    const values = parseInput(registerSchema, input);
    const supabase = await createSupabaseServerClient();
    const open = check(await supabase.rpc("setup_required"));
    if (!open) throw new ActionError("Pendaftaran ditutup. Minta undangan dari Owner/Admin.", "forbidden");
    const { data, error } = await supabase.auth.signUp({
      email: values.email,
      password: values.password,
      options: {
        data: { full_name: values.fullName },
        emailRedirectTo: `${publicEnv.NEXT_PUBLIC_APP_URL}/auth/callback?next=/dashboard`,
      },
    });
    if (error) throw new ActionError(error.message.includes("registered") ? "Email sudah terdaftar." : "Pendaftaran gagal. Coba lagi.", "validation");
    return { needsConfirmation: !data.session };
  });
}

export async function updateProfileAction(input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    const session = await requireAction();
    const values = parseInput(profileSchema, input);
    const supabase = await createSupabaseServerClient();
    check(
      await supabase
        .from("profiles")
        .update({ full_name: values.fullName, phone: values.phone || null, job_title: values.jobTitle || null })
        .eq("id", session.userId),
    );
    revalidatePath("/", "layout");
    return null;
  }, "Profil diperbarui");
}
