import { guardPage } from "@/lib/auth/guard";
import DashboardClient from "@/app/dashboard/dashboard-client";

export default async function DashboardPage() {
  await guardPage("view_private_account");
  return <DashboardClient />;
}
