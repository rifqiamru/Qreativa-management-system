import { z } from "zod";

const email = z.email("Email tidak valid").trim().toLowerCase().max(254);
export const passwordSchema = z
  .string()
  .min(8, "Minimal 8 karakter")
  .max(72, "Maksimal 72 karakter")
  .regex(/[A-Za-z]/, "Harus mengandung huruf")
  .regex(/[0-9]/, "Harus mengandung angka");

export const loginSchema = z.object({ email, password: z.string().min(1, "Password wajib diisi") });
export const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, "Nama minimal 2 karakter").max(120),
    email,
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((v) => v.password === v.confirmPassword, { path: ["confirmPassword"], message: "Konfirmasi password tidak sama" });
export const forgotSchema = z.object({ email });
export const resetSchema = z
  .object({ password: passwordSchema, confirmPassword: z.string() })
  .refine((v) => v.password === v.confirmPassword, { path: ["confirmPassword"], message: "Konfirmasi password tidak sama" });

export const profileSchema = z.object({
  fullName: z.string().trim().min(2, "Nama minimal 2 karakter").max(120),
  phone: z
    .string()
    .trim()
    .regex(/^[0-9+() -]{6,20}$/, "Nomor telepon tidak valid")
    .or(z.literal("")),
  jobTitle: z.string().trim().max(80).or(z.literal("")),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type ProfileInput = z.infer<typeof profileSchema>;

/** Only same-origin relative redirects (prevents open redirects). */
export function safeNextPath(next: string | null | undefined, fallback = "/dashboard"): string {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  return next;
}
