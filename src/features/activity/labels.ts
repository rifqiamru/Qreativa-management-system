export const ENTITY_LABELS: Record<string, string> = {
  customer: "Pelanggan",
  lead: "Prospek",
  product: "Produk",
  product_category: "Kategori",
  quotation: "Quotation",
  order: "Pesanan",
  order_cost: "Biaya pesanan",
  order_attachment: "Lampiran",
  payment: "Pembayaran",
  user: "Pengguna",
  role: "Role",
  setting: "Pengaturan",
  document_type: "Penomoran",
};

export const ACTION_LABELS: Record<string, string> = {
  created: "membuat",
  updated: "mengubah",
  saved: "menyimpan",
  deleted: "menghapus",
  archived: "mengarsipkan",
  status_changed: "mengubah status",
  converted: "mengonversi",
  verified: "memverifikasi",
  rejected: "menolak",
  refunded: "merefund",
  role_assigned: "memberi role",
  role_revoked: "mencabut role",
  permission_granted: "memberi izin",
  permission_revoked: "mencabut izin",
};

export function entityHref(type: string, id: string | null): string | null {
  if (!id) return null;
  switch (type) {
    case "customer":
      return `/customers/${id}`;
    case "lead":
      return `/leads/${id}`;
    case "quotation":
      return `/quotations/${id}`;
    case "order":
      return `/orders/${id}`;
    default:
      return null;
  }
}
