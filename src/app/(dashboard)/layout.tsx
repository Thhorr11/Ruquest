import { redirect } from "next/navigation";
import { getAuthenticatedSession } from "@/lib/server/auth-session";
import { WorkspaceProvider } from "@/hooks/use-workspace-data";
import { AppShell } from "@/components/dashboard/app-shell";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await getAuthenticatedSession();
  if (!session) {
    redirect("/login");
  }

  return (
    <WorkspaceProvider>
      <AppShell>{children}</AppShell>
    </WorkspaceProvider>
  );
}
