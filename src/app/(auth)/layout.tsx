import { Logo } from "@/components/layout/logo";
import { ThemeToggle } from "@/components/layout/theme";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative flex min-h-dvh flex-col items-center justify-center bg-[radial-gradient(ellipse_at_top,var(--color-accent),transparent_60%)] px-4 py-10">
      <div className="absolute right-3 top-3">
        <ThemeToggle />
      </div>
      <Logo className="mb-6" />
      <div className="w-full max-w-md">{children}</div>
      <p className="mt-8 text-xs text-muted-foreground">© Qreativa · Sistem internal</p>
    </div>
  );
}
