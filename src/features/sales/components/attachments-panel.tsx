"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { FileText, Paperclip, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { NativeSelect } from "@/components/ui/input";
import { EmptyState } from "@/components/ui/states";
import { ConfirmActionButton } from "@/components/forms/confirm-action-button";
import { FileLink } from "@/components/forms/file-link";
import { handleResult } from "@/lib/actions/client";
import { uploadPrivateFile } from "@/lib/storage-client";
import { formatDateTime } from "@/lib/utils/dates";
import { addAttachmentAction, deleteAttachmentAction } from "../actions";
import { ATTACHMENT_CATEGORIES, type AttachmentCategory } from "../constants";

interface Attachment {
  id: string;
  file_name: string;
  file_path: string;
  category: AttachmentCategory;
  size_bytes: number;
  created_at: string;
  uploader: { full_name: string } | null;
}

function size(bytes: number) {
  return bytes > 1024 * 1024 ? `${(bytes / 1024 / 1024).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export function AttachmentsPanel({ orderId, attachments, canManage }: { orderId: string; attachments: Attachment[]; canManage: boolean }) {
  const router = useRouter();
  const [category, setCategory] = useState<AttachmentCategory>("brief");
  const [busy, setBusy] = useState(false);

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    for (const file of Array.from(files)) {
      const r = await uploadPrivateFile(`orders/${orderId}`, file);
      if ("error" in r) {
        toast.error(`${file.name}: ${r.error}`);
        continue;
      }
      handleResult(
        await addAttachmentAction({ orderId, category, filePath: r.path, fileName: file.name.slice(0, 200), mimeType: file.type, sizeBytes: file.size, description: "" }),
      );
    }
    setBusy(false);
    router.refresh();
  }

  return (
    <div className="space-y-3">
      {canManage ? (
        <Card>
          <CardContent className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:p-4">
            <NativeSelect aria-label="Kategori lampiran" className="sm:w-48" value={category} onChange={(e) => setCategory(e.target.value as AttachmentCategory)}>
              {ATTACHMENT_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </NativeSelect>
            <label className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-md border border-dashed px-3 py-2 text-sm hover:bg-muted">
              <Upload className="size-4" /> {busy ? "Mengunggah…" : "Pilih file (PDF, gambar, dokumen, maks 20 MB)"}
              <input type="file" multiple className="sr-only" disabled={busy} onChange={(e) => { void upload(e.target.files); e.target.value = ""; }} />
            </label>
          </CardContent>
        </Card>
      ) : null}
      {attachments.length === 0 ? (
        <EmptyState icon={Paperclip} title="Belum ada lampiran" description="Simpan brief, referensi, PO, atau kontrak pelanggan di sini. File bersifat privat." />
      ) : (
        <ul className="divide-y rounded-xl border bg-card">
          {attachments.map((a) => (
            <li key={a.id} className="flex items-center gap-3 px-4 py-3 text-sm">
              <FileText className="size-5 shrink-0 text-muted-foreground" aria-hidden />
              <div className="min-w-0 flex-1">
                <FileLink path={a.file_path} className="max-w-full truncate">
                  {a.file_name}
                </FileLink>
                <p className="text-xs text-muted-foreground">
                  {size(a.size_bytes)} · {formatDateTime(a.created_at)}
                  {a.uploader?.full_name ? ` · ${a.uploader.full_name}` : ""}
                </p>
              </div>
              <Badge variant="secondary">{ATTACHMENT_CATEGORIES.find((c) => c.value === a.category)?.label}</Badge>
              {canManage ? (
                <ConfirmActionButton variant="ghost" size="icon-sm" aria-label="Hapus lampiran" title={`Hapus ${a.file_name}?`} destructive confirmLabel="Hapus" action={() => deleteAttachmentAction(a.id, orderId)}>
                  <Trash2 />
                </ConfirmActionButton>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
