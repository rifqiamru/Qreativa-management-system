"use client";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import type { z } from "zod";
import { ArrowRightLeft, Mail, MapPin, MessageCircle, NotebookPen, Phone, Trash2, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { EmptyState } from "@/components/ui/states";
import { ConfirmActionButton } from "@/components/forms/confirm-action-button";
import { handleResult } from "@/lib/actions/client";
import type { ActionResult } from "@/lib/actions/result";
import { formatDateTime } from "@/lib/utils/dates";
import { COMMUNICATION_TYPES, communicationLabel, type CommunicationType } from "../constants";
import { leadActivitySchema, customerActivitySchema, type LeadActivityValues } from "../schemas";

export interface TimelineEntry {
  id: string;
  type: CommunicationType;
  summary: string;
  occurredAt: string;
  author: string | null;
  nextFollowUpAt?: string | null;
  deletable: boolean;
}

const ICONS: Record<CommunicationType, typeof Phone> = {
  call: Phone,
  whatsapp: MessageCircle,
  email: Mail,
  meeting: Users,
  visit: MapPin,
  note: NotebookPen,
  stage_change: ArrowRightLeft,
};

export function Timeline({ entries, entityId, onDelete }: { entries: TimelineEntry[]; entityId: string; onDelete?: (id: string, entityId: string) => Promise<ActionResult> }) {
  if (entries.length === 0) return <EmptyState title="Belum ada riwayat" description="Catat setiap komunikasi agar tim mengetahui konteks pelanggan." />;
  return (
    <ol className="relative space-y-4 border-l pl-6">
      {entries.map((e) => {
        const Icon = ICONS[e.type];
        return (
          <li key={e.id} className="relative">
            <span className="absolute -left-[37px] flex size-6 items-center justify-center rounded-full border bg-card text-muted-foreground">
              <Icon className="size-3.5" aria-hidden />
            </span>
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground">
                  {communicationLabel(e.type)} · {formatDateTime(e.occurredAt)}
                  {e.author ? ` · ${e.author}` : ""}
                </p>
                <p className="mt-0.5 whitespace-pre-wrap text-sm">{e.summary}</p>
                {e.nextFollowUpAt ? <p className="mt-1 text-xs text-info">Follow-up berikutnya: {formatDateTime(e.nextFollowUpAt)}</p> : null}
              </div>
              {onDelete && e.deletable ? (
                <ConfirmActionButton variant="ghost" size="icon-sm" aria-label="Hapus catatan" title="Hapus catatan ini?" destructive confirmLabel="Hapus" action={() => onDelete(e.id, entityId)}>
                  <Trash2 />
                </ConfirmActionButton>
              ) : null}
            </div>
          </li>
        );
      })}
    </ol>
  );
}

type CustomerActivityInput = z.input<typeof customerActivitySchema>;
type LeadActivityInput = z.input<typeof leadActivitySchema>;

/** Log a communication for a customer or a follow-up for a lead. */
export function ActivityForm(
  props:
    | { kind: "customer"; entityId: string; action: (input: CustomerActivityInput) => Promise<ActionResult> }
    | { kind: "lead"; entityId: string; action: (input: LeadActivityInput) => Promise<ActionResult> },
) {
  const router = useRouter();
  const isLead = props.kind === "lead";
  const form = useForm<LeadActivityInput, unknown, LeadActivityValues>({
    resolver: zodResolver(leadActivitySchema),
    defaultValues: { leadId: props.entityId, activityType: "whatsapp", summary: "", occurredAt: "", nextFollowUpAt: "" },
  });
  const { errors, isSubmitting } = form.formState;

  async function onSubmit() {
    const v = form.getValues();
    const result =
      props.kind === "lead"
        ? await props.action(v)
        : await props.action({ customerId: props.entityId, activityType: v.activityType, summary: v.summary, occurredAt: v.occurredAt });
    handleResult(result);
    if (result.ok) {
      form.reset({ leadId: props.entityId, activityType: v.activityType, summary: "", occurredAt: "", nextFollowUpAt: "" });
      router.refresh();
    }
  }

  return (
    <Card>
      <CardContent className="p-4 sm:p-4">
        <form className="space-y-3" noValidate onSubmit={form.handleSubmit(onSubmit)}>
          <div className="grid gap-3 sm:grid-cols-[10rem_1fr]">
            <Field label="Jenis" htmlFor="act-type">
              <NativeSelect id="act-type" {...form.register("activityType")}>
                {COMMUNICATION_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </NativeSelect>
            </Field>
            <Field label="Waktu (kosong = sekarang)" htmlFor="act-time" error={errors.occurredAt?.message}>
              <Input id="act-time" type="datetime-local" {...form.register("occurredAt")} />
            </Field>
          </div>
          <Field label={isLead ? "Hasil follow-up" : "Ringkasan komunikasi"} htmlFor="act-summary" error={errors.summary?.message} required>
            <Textarea id="act-summary" rows={3} {...form.register("summary")} />
          </Field>
          {isLead ? (
            <Field label="Jadwal follow-up berikutnya" htmlFor="act-next" error={errors.nextFollowUpAt?.message}>
              <Input id="act-next" type="datetime-local" {...form.register("nextFollowUpAt")} />
            </Field>
          ) : null}
          <div className="flex justify-end">
            <Button type="submit" size="sm" loading={isSubmitting}>
              Simpan catatan
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
