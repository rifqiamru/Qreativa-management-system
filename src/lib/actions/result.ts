import "server-only";
import { ZodError, type ZodType } from "zod";
import { ActionError, dbErrorToActionError, isDbError } from "./errors";

export type ActionResult<T = null> =
  | { ok: true; data: T; message?: string }
  | { ok: false; error: string; code: string; fieldErrors?: Record<string, string> };

export function zodFieldErrors(error: ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".");
    if (key && !out[key]) out[key] = issue.message;
  }
  return out;
}

/** Validate untrusted input on the server with the same schema used by the form. */
export function parseInput<S extends ZodType>(schema: S, input: unknown): ReturnType<S["parse"]> {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new ActionError(result.error.issues[0]?.message ?? "Data tidak valid", "validation", zodFieldErrors(result.error));
  }
  return result.data as ReturnType<S["parse"]>;
}

/** Throws the database error as an ActionError when present. */
export function check<T>(result: { data: T | null; error: unknown }): T {
  if (result.error) {
    if (isDbError(result.error)) throw dbErrorToActionError(result.error);
    throw result.error;
  }
  return result.data as T;
}

/** Uniform error handling for Server Actions. Never leaks internals to the client. */
export async function runAction<T>(fn: () => Promise<T>, message?: string): Promise<ActionResult<T>> {
  try {
    const data = await fn();
    return { ok: true, data, message };
  } catch (error) {
    if (error instanceof ActionError) {
      return { ok: false, error: error.message, code: error.code, fieldErrors: error.fieldErrors };
    }
    if (error instanceof ZodError) {
      return { ok: false, error: error.issues[0]?.message ?? "Data tidak valid", code: "validation", fieldErrors: zodFieldErrors(error) };
    }
    if (isDbError(error)) {
      const mapped = dbErrorToActionError(error);
      if (mapped.code === "server_error") console.error("[action:db]", error);
      return { ok: false, error: mapped.message, code: mapped.code };
    }
    console.error("[action]", error);
    return { ok: false, error: "Terjadi kesalahan. Coba lagi.", code: "server_error" };
  }
}
