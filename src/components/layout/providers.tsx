"use client";
import { Toaster } from "sonner";
import { ServiceWorkerRegistrar } from "./service-worker-registrar";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <Toaster position="top-center" richColors closeButton />
      <ServiceWorkerRegistrar />
    </>
  );
}
