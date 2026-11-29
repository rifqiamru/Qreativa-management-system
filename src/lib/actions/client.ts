"use client";
import { toast } from "sonner";
import type { FieldValues, Path, UseFormSetError } from "react-hook-form";
import type { ActionResult } from "./result";

/**
 * Handles an ActionResult on the client: shows a toast, maps server field
 * errors back onto the form, and returns the data on success.
 */
export function handleResult<T, F extends FieldValues = FieldValues>(
  result: ActionResult<T>,
  opts: { success?: string; setError?: UseFormSetError<F> } = {},
): T | undefined {
  if (result.ok) {
    const message = opts.success ?? result.message;
    if (message) toast.success(message);
    return result.data;
  }
  if (result.fieldErrors && opts.setError) {
    for (const [key, message] of Object.entries(result.fieldErrors)) {
      opts.setError(key as Path<F>, { type: "server", message });
    }
  }
  toast.error(result.error);
  return undefined;
}
