"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { handleResult } from "@/lib/actions/client";
import { registerOwnerAction } from "../actions";
import { registerSchema, type RegisterInput } from "../schemas";

export function RegisterOwnerForm() {
  const router = useRouter();
  const [sent, setSent] = useState(false);
  const form = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: { fullName: "", email: "", password: "", confirmPassword: "" },
  });
  const { errors, isSubmitting } = form.formState;

  async function onSubmit(values: RegisterInput) {
    const data = handleResult(await registerOwnerAction(values), { setError: form.setError });
    if (!data) return;
    if (data.needsConfirmation) setSent(true);
    else {
      router.replace("/dashboard");
      router.refresh();
    }
  }

  if (sent) {
    return (
      <Card>
        <CardContent className="flex flex-col items-center gap-3 py-10 text-center">
          <MailCheck className="size-10 text-teal" aria-hidden />
          <p className="font-semibold">Cek email Anda</p>
          <p className="text-sm text-muted-foreground">Klik tautan verifikasi yang kami kirim untuk mengaktifkan akun Owner.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-xl">Setup awal: akun Owner</CardTitle>
        <CardDescription>Akun pertama otomatis menjadi Owner dengan akses penuh. Pengguna lain ditambahkan melalui undangan.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <Field label="Nama lengkap" htmlFor="fullName" error={errors.fullName?.message} required>
            <Input id="fullName" autoComplete="name" {...form.register("fullName")} />
          </Field>
          <Field label="Email" htmlFor="email" error={errors.email?.message} required>
            <Input id="email" type="email" autoComplete="email" {...form.register("email")} />
          </Field>
          <Field label="Password" htmlFor="password" error={errors.password?.message} hint="Minimal 8 karakter, berisi huruf dan angka" required>
            <Input id="password" type="password" autoComplete="new-password" {...form.register("password")} />
          </Field>
          <Field label="Konfirmasi password" htmlFor="confirmPassword" error={errors.confirmPassword?.message} required>
            <Input id="confirmPassword" type="password" autoComplete="new-password" {...form.register("confirmPassword")} />
          </Field>
          <Button type="submit" className="w-full" size="lg" loading={isSubmitting}>
            Buat akun Owner
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
