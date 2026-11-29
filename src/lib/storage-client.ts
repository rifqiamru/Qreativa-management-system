"use client";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";

export const MAX_UPLOAD_BYTES = 20 * 1024 * 1024;
export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
export const DOCUMENT_TYPES = [
  ...IMAGE_TYPES, "image/gif", "image/svg+xml", "application/pdf", "application/zip", "text/plain", "application/postscript", "image/vnd.adobe.photoshop",
  "application/msword", "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "application/vnd.openxmlformats-officedocument.presentationml.presentation",
];

export function safeFileName(name: string): string {
  const dot = name.lastIndexOf(".");
  const base = (dot > 0 ? name.slice(0, dot) : name).normalize("NFKD").replace(/[^A-Za-z0-9._-]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "file";
  const ext = dot > 0 ? name.slice(dot + 1).toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 8) : "";
  return ext ? `${base}.${ext}` : base;
}

/**
 * Uploads directly from the browser to the private bucket. Storage RLS
 * decides whether the user may write to the folder; the bucket enforces
 * size and MIME limits again on the server.
 */
export async function uploadPrivateFile(folder: string, file: File, allowed: string[] = DOCUMENT_TYPES): Promise<{ path: string } | { error: string }> {
  if (file.size <= 0) return { error: "File kosong" };
  if (file.size > MAX_UPLOAD_BYTES) return { error: "Ukuran file maksimal 20 MB" };
  if (!allowed.includes(file.type)) return { error: "Jenis file tidak diizinkan" };
  const path = `${folder}/${crypto.randomUUID()}-${safeFileName(file.name)}`;
  const { error } = await getSupabaseBrowserClient().storage.from("qms-files").upload(path, file, { contentType: file.type, upsert: false });
  if (error) return { error: error.message.includes("row-level security") ? "Anda tidak memiliki izin mengunggah file" : "Gagal mengunggah file" };
  return { path };
}
