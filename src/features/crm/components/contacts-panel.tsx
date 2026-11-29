"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Mail, MessageCircle, Pencil, Phone, Plus, Star, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Sheet } from "@/components/ui/dialog";
import { Input, Textarea } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/switch";
import { EmptyState } from "@/components/ui/states";
import { ConfirmActionButton } from "@/components/forms/confirm-action-button";
import { handleResult } from "@/lib/actions/client";
import type { Tables } from "@/types/database";
import { deleteContactAction, saveContactAction } from "../actions";
import { whatsappLink } from "../constants";
import { contactSchema, type ContactFormInput, type ContactValues } from "../schemas";

type Contact = Tables<"customer_contacts">;

function ContactSheet({ customerId, contact, open, onOpenChange }: { customerId: string; contact: Contact | null; open: boolean; onOpenChange: (o: boolean) => void }) {
  const router = useRouter();
  const form = useForm<ContactFormInput, unknown, ContactValues>({
    resolver: zodResolver(contactSchema),
    values: {
      id: contact?.id ?? "",
      customerId,
      name: contact?.name ?? "",
      position: contact?.position ?? "",
      phone: contact?.phone ?? "",
      whatsapp: contact?.whatsapp ?? "",
      email: contact?.email ?? "",
      isPrimary: contact?.is_primary ?? false,
      notes: contact?.notes ?? "",
    },
  });
  const { errors, isSubmitting } = form.formState;
  return (
    <Sheet open={open} onOpenChange={onOpenChange} title={contact ? "Edit kontak" : "Kontak baru"}>
      <form
        className="space-y-4"
        noValidate
        onSubmit={form.handleSubmit(async () => {
          const r = await saveContactAction(form.getValues());
          handleResult(r, { setError: form.setError });
          if (r.ok) {
            onOpenChange(false);
            router.refresh();
          }
        })}
      >
        <Field label="Nama" htmlFor="c-name" error={errors.name?.message} required>
          <Input id="c-name" {...form.register("name")} />
        </Field>
        <Field label="Jabatan" htmlFor="c-position" error={errors.position?.message}>
          <Input id="c-position" {...form.register("position")} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="WhatsApp" htmlFor="c-wa" error={errors.whatsapp?.message}>
            <Input id="c-wa" inputMode="tel" {...form.register("whatsapp")} />
          </Field>
          <Field label="Telepon" htmlFor="c-phone" error={errors.phone?.message}>
            <Input id="c-phone" inputMode="tel" {...form.register("phone")} />
          </Field>
        </div>
        <Field label="Email" htmlFor="c-email" error={errors.email?.message}>
          <Input id="c-email" type="email" {...form.register("email")} />
        </Field>
        <Field label="Catatan" htmlFor="c-notes" error={errors.notes?.message}>
          <Textarea id="c-notes" {...form.register("notes")} />
        </Field>
        <label className="flex items-center gap-2 text-sm">
          <Checkbox {...form.register("isPrimary")} /> Jadikan kontak utama
        </label>
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
            Batal
          </Button>
          <Button type="submit" loading={isSubmitting}>
            Simpan
          </Button>
        </div>
      </form>
    </Sheet>
  );
}

export function ContactsPanel({ customerId, contacts, canManage }: { customerId: string; contacts: Contact[]; canManage: boolean }) {
  const [editing, setEditing] = useState<Contact | null>(null);
  const [open, setOpen] = useState(false);
  return (
    <div className="space-y-3">
      {canManage ? (
        <div className="flex justify-end">
          <Button
            size="sm"
            onClick={() => {
              setEditing(null);
              setOpen(true);
            }}
          >
            <Plus /> Tambah kontak
          </Button>
        </div>
      ) : null}
      {contacts.length === 0 ? (
        <EmptyState title="Belum ada kontak tambahan" description="Simpan PIC, bagian keuangan, atau kontak lain dari pelanggan ini." />
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {contacts.map((c) => {
            const wa = whatsappLink(c.whatsapp);
            return (
              <Card key={c.id}>
                <CardContent className="space-y-2 p-4 sm:p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-medium">
                        {c.name} {c.is_primary ? <Badge variant="teal"><Star className="size-3" /> Utama</Badge> : null}
                      </p>
                      <p className="text-xs text-muted-foreground">{c.position ?? "—"}</p>
                    </div>
                    {canManage ? (
                      <div className="flex gap-1">
                        <Button
                          variant="ghost"
                          size="icon-sm"
                          aria-label="Edit kontak"
                          onClick={() => {
                            setEditing(c);
                            setOpen(true);
                          }}
                        >
                          <Pencil />
                        </Button>
                        <ConfirmActionButton
                          variant="ghost"
                          size="icon-sm"
                          aria-label="Hapus kontak"
                          title={`Hapus kontak ${c.name}?`}
                          destructive
                          confirmLabel="Hapus"
                          action={() => deleteContactAction(c.id, customerId)}
                        >
                          <Trash2 />
                        </ConfirmActionButton>
                      </div>
                    ) : null}
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
                    {c.whatsapp ? (
                      wa ? (
                        <a href={wa} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 text-teal hover:underline">
                          <MessageCircle className="size-3.5" /> {c.whatsapp}
                        </a>
                      ) : (
                        <span>{c.whatsapp}</span>
                      )
                    ) : null}
                    {c.phone ? (
                      <a href={`tel:${c.phone}`} className="inline-flex items-center gap-1 hover:underline">
                        <Phone className="size-3.5" /> {c.phone}
                      </a>
                    ) : null}
                    {c.email ? (
                      <a href={`mailto:${c.email}`} className="inline-flex items-center gap-1 hover:underline">
                        <Mail className="size-3.5" /> {c.email}
                      </a>
                    ) : null}
                  </div>
                  {c.notes ? <p className="text-sm text-muted-foreground">{c.notes}</p> : null}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
      {canManage ? <ContactSheet customerId={customerId} contact={editing} open={open} onOpenChange={setOpen} /> : null}
    </div>
  );
}
