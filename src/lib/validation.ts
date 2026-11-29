import { z } from "zod";
import { MAX_RUPIAH } from "@/lib/utils/money";

/** Shared Zod building blocks. Empty strings from forms become null. */
export const optText = (max: number) =>
  z
    .string()
    .trim()
    .max(max, `Maksimal ${max} karakter`)
    .transform((v) => (v === "" ? null : v));

export const reqText = (label: string, min = 2, max = 200) =>
  z.string().trim().min(min, `${label} minimal ${min} karakter`).max(max, `${label} maksimal ${max} karakter`);

export const optPhone = z
  .string()
  .trim()
  .refine((v) => v === "" || /^[0-9+() -]{6,20}$/.test(v), "Nomor tidak valid (6-20 digit)")
  .transform((v) => (v === "" ? null : v));

export const optEmail = z
  .string()
  .trim()
  .toLowerCase()
  .refine((v) => v === "" || z.email().safeParse(v).success, "Email tidak valid")
  .transform((v) => (v === "" ? null : v));

export const optPostal = z
  .string()
  .trim()
  .refine((v) => v === "" || /^[0-9]{5}$/.test(v), "Kode pos 5 digit")
  .transform((v) => (v === "" ? null : v));

export const uuid = z.uuid("ID tidak valid");
export const optUuid = z
  .string()
  .trim()
  .refine((v) => v === "" || z.uuid().safeParse(v).success, "Pilihan tidak valid")
  .transform((v) => (v === "" ? null : v));

export const rupiah = (label = "Nominal") =>
  z
    .number({ message: `${label} wajib diisi` })
    .int(`${label} harus bilangan bulat`)
    .min(0, `${label} tidak boleh negatif`)
    .max(MAX_RUPIAH, `${label} terlalu besar`);

export const positiveRupiah = (label = "Nominal") => rupiah(label).min(1, `${label} harus lebih dari 0`);

export const quantity = z
  .number({ message: "Kuantitas wajib diisi" })
  .positive("Kuantitas harus lebih dari 0")
  .max(99_999_999_999, "Kuantitas terlalu besar")
  .refine((v) => Math.abs(Math.round(v * 1000) - v * 1000) < 1e-6, "Maksimal 3 angka desimal");

export const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Tanggal tidak valid");
export const optDate = z
  .string()
  .trim()
  .refine((v) => v === "" || /^\d{4}-\d{2}-\d{2}$/.test(v), "Tanggal tidak valid")
  .transform((v) => (v === "" ? null : v));

/** datetime-local ("2026-11-29T10:00") interpreted in WIB → ISO string. */
export const optDateTimeLocal = z
  .string()
  .trim()
  .refine((v) => v === "" || /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(v), "Waktu tidak valid")
  .transform((v) => (v === "" ? null : new Date(`${v}:00+07:00`).toISOString()));

export const percentBp = z
  .number({ message: "Persentase wajib diisi" })
  .min(0, "Minimal 0%")
  .max(100, "Maksimal 100%")
  .transform((v) => Math.round(v * 100));
