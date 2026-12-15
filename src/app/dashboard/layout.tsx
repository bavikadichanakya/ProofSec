import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import ClientDashboardLayout from "./ClientDashboardLayout";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    if (process.env.NODE_ENV === "development") {
      const localDevUser = {
        id: "local-dev",
        email: "local@proofsec.dev",
        user_metadata: { full_name: "Local Developer" },
      };
      return (
        <ClientDashboardLayout user={localDevUser}>
          {children}
        </ClientDashboardLayout>
      );
    }
    redirect("/setup");
  }

  const supabase = await createClient();
  const { data: { session } } = await supabase.auth.getSession();

  if (!session?.user) {
    redirect("/login");
  }

  return (
    <ClientDashboardLayout user={session.user}>
      {children}
    </ClientDashboardLayout>
  );
}
