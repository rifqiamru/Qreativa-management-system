"use client";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "sonner";
import type { z } from "zod";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { handleResult } from "@/lib/actions/client";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { updateProfileAction } from "../actions";
import { profileSchema, resetSchema, type ProfileInput } from "../schemas";

export function ProfileForm({ defaults, email }: { defaults: ProfileInput; email: string }) {
  const form = useForm<ProfileInput>({ resolver: zodResolver(profileSchema), defaultValues: defaults });
  const pw = useForm<z.infer<typeof resetSchema>>({ resolver: zodResolver(resetSchema), defaultValues: { password: "", confirmPassword: "" } });

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Data diri</CardTitle>
          <CardDescription>{email}</CardDescription>
        </CardHeader>
        <CardContent>
          <form
            className="space-y-4"
            noValidate
            onSubmit={form.handleSubmit(async (v) => {
              handleResult(await updateProfileAction(v), { setError: form.setError });
            })}
          >
            <Field label="Nama lengkap" htmlFor="fullName" error={form.formState.errors.fullName?.message} required>
              <Input id="fullName" {...form.register("fullName")} />
            </Field>
            <Field label="Telepon / WhatsApp" htmlFor="phone" error={form.formState.errors.phone?.message}>
              <Input id="phone" inputMode="tel" {...form.register("phone")} />
            </Field>
            <Field label="Jabatan" htmlFor="jobTitle" error={form.formState.errors.jobTitle?.message}>
              <Input id="jobTitle" {...form.register("jobTitle")} />
            </Field>
            <Button type="submit" loading={form.formState.isSubmitting}>
              Simpan profil
            </Button>
          </form>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>Ganti password</CardTitle>
          <CardDescription>Minimal 8 karakter, berisi huruf dan angka.</CardDescription>
        </CardHeader>
        <CardContent>
          <form
            className="space-y-4"
            noValidate
            onSubmit={pw.handleSubmit(async ({ password }) => {
              const { error } = await getSupabaseBrowserClient().auth.updateUser({ password });
              if (error) toast.error("Gagal mengganti password. Coba login ulang lalu ulangi.");
              else {
                toast.success("Password diperbarui");
                pw.reset();
              }
            })}
          >
            <Field label="Password baru" htmlFor="password" error={pw.formState.errors.password?.message}>
              <Input id="password" type="password" autoComplete="new-password" {...pw.register("password")} />
            </Field>
            <Field label="Konfirmasi password" htmlFor="confirmPassword" error={pw.formState.errors.confirmPassword?.message}>
              <Input id="confirmPassword" type="password" autoComplete="new-password" {...pw.register("confirmPassword")} />
            </Field>
            <Button type="submit" variant="outline" loading={pw.formState.isSubmitting}>
              Ganti password
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
