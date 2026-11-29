import type { Metadata } from "next";
import { PageHeader } from "@/components/ui/states";
import { can } from "@/lib/permissions";
import { requirePage } from "@/lib/auth/session";
import { check } from "@/lib/actions/result";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { NumberingSettings, type NumberingRow } from "@/features/settings/components/settings-forms";

export const metadata: Metadata = { title: "Document Numbering" };

export default async function NumberingPage() {
  const session = await requirePage(["numbering.manage", "settings.manage"]);
  const supabase = await createSupabaseServerClient();
  const [types, sequences] = await Promise.all([
    supabase.from("document_types").select("*").order("created_at"),
    supabase.from("document_sequences").select("*").order("period_year", { ascending: false }),
  ]);
  const seqs = check(sequences);
  const rows: NumberingRow[] = await Promise.all(
    check(types).map(async (t) => {
      const { data: preview } = await supabase.rpc("preview_document_number", { p_doc_type: t.doc_type });
      return {
        docType: t.doc_type as NumberingRow["docType"],
        name: t.name,
        prefix: t.prefix,
        code: t.code,
        padding: t.padding,
        yearlyReset: t.yearly_reset,
        preview: preview ?? null,
        sequences: seqs.filter((s) => s.doc_type === t.doc_type).map((s) => ({ id: s.id, periodYear: s.period_year, lastNumber: s.last_number })),
      };
    }),
  );
  return (
    <>
      <PageHeader
        title="Document Numbering"
        description="Nomor dibuat atomik oleh database saat dokumen disimpan. Nomor yang sudah terbit tidak pernah dipakai ulang; penghitung hanya bisa maju."
      />
      <NumberingSettings rows={rows} canEdit={can(session, "numbering.manage")} />
    </>
  );
}
