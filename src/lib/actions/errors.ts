export type ActionErrorCode =
  | "unauthenticated"
  | "forbidden"
  | "validation"
  | "not_found"
  | "conflict"
  | "invalid_state"
  | "server_error";

export class ActionError extends Error {
  constructor(
    message: string,
    public readonly code: ActionErrorCode = "invalid_state",
    public readonly fieldErrors?: Record<string, string>,
  ) {
    super(message);
    this.name = "ActionError";
  }
}

interface DbErrorLike {
  code?: string;
  message: string;
  details?: string | null;
  hint?: string | null;
}

export function isDbError(error: unknown): error is DbErrorLike {
  return typeof error === "object" && error !== null && "message" in error && "code" in error && typeof (error as DbErrorLike).code === "string";
}

const CONSTRAINT_MESSAGES: Record<string, string> = {
  products_sku_unique: "SKU sudah dipakai produk lain",
  product_categories_name_key: "Nama kategori sudah ada",
  product_categories_code_key: "Kode kategori sudah ada",
  customer_contacts_one_primary: "Pelanggan sudah memiliki kontak utama",
  customer_addresses_one_default: "Pelanggan sudah memiliki alamat utama",
  leads_lost_needs_reason: "Alasan kalah (lost) wajib diisi",
  quotations_valid_range: "Masa berlaku tidak boleh sebelum tanggal quotation",
  orders_deadline_range: "Deadline tidak boleh sebelum tanggal pesanan",
  roles_code_key: "Kode role sudah dipakai",
};

/**
 * Translate a PostgREST/Postgres error into a user-facing message.
 * Business rules raised by our SQL functions use custom SQLSTATEs and carry
 * Indonesian messages that are safe to show.
 */
export function dbErrorToActionError(error: DbErrorLike): ActionError {
  const text = `${error.message} ${error.details ?? ""}`;
  const constraint = Object.keys(CONSTRAINT_MESSAGES).find((name) => text.includes(name));
  switch (error.code) {
    case "42501":
      return new ActionError(
        error.message.startsWith("Akses ditolak") || error.message.startsWith("Hanya") ? error.message : "Anda tidak memiliki izin untuk tindakan ini.",
        "forbidden",
      );
    case "23505":
      return new ActionError(constraint ? CONSTRAINT_MESSAGES[constraint]! : "Data sudah ada (duplikat).", "conflict");
    case "23503":
      return new ActionError("Data masih digunakan atau referensinya tidak valid.", "conflict");
    case "23514":
      return new ActionError(constraint ? CONSTRAINT_MESSAGES[constraint]! : "Data tidak memenuhi aturan validasi.", "validation");
    case "22P02":
    case "22007":
    case "22008":
      return new ActionError("Format data tidak valid.", "validation");
    case "P0001":
      return new ActionError(error.message, "validation");
    case "P0002":
      return new ActionError(error.message, "not_found");
    case "P0010":
    case "P0011":
    case "P0012":
      return new ActionError(error.message, "invalid_state");
    case "PGRST116":
      return new ActionError("Data tidak ditemukan atau Anda tidak memiliki akses.", "not_found");
    default:
      return new ActionError("Terjadi kesalahan pada server. Coba lagi.", "server_error");
  }
}
