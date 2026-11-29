import { AppShell } from "@/components/layout/app-shell";
import { SessionProvider } from "@/components/layout/session-context";
import { requirePage } from "@/lib/auth/session";
import { getAttentionItems } from "@/features/dashboard/attention.server";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const session = await requirePage();
  const attention = await getAttentionItems(session);
  return (
    <SessionProvider
      value={{
        userId: session.userId,
        fullName: session.fullName,
        email: session.email,
        isOwner: session.isOwner,
        roles: session.roles,
        permissions: [...session.permissions],
      }}
    >
      <AppShell attention={attention}>{children}</AppShell>
    </SessionProvider>
  );
}
