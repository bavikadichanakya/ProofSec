import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import ClientDashboardLayout from "./ClientDashboardLayout";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  return (
    <ClientDashboardLayout user={user}>
      {children}
    </ClientDashboardLayout>
  );
}
