import { redirect } from "next/navigation";
import { Routes } from "@/lib/routes";

export default async function InvestigationDetailsPage(props: { params: Promise<{ id: string, investigationId: string }> }) {
  const params = await props.params;
  
  // Lightweight server redirect to the canonical route
  redirect(Routes.investigationResult(params.investigationId));
}
