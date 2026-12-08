import { NextResponse } from "next/server";
import { requireApiOrSessionAuth } from "@/lib/auth/server";
import { complianceEngine } from "@/lib/compliance/complianceEngine";
import {
  ComplianceFrameworkSchema,
  ExportFormatSchema,
} from "@/lib/compliance/types";

export async function GET(req: Request) {
  const auth = await requireApiOrSessionAuth(req);
  if (!auth.ok) return auth.response;

  const url = new URL(req.url);
  const fwParsed = ComplianceFrameworkSchema.safeParse(
    url.searchParams.get("framework") || "ALL"
  );
  const fmtParsed = ExportFormatSchema.safeParse(
    url.searchParams.get("format") || "json"
  );

  if (!fwParsed.success || !fmtParsed.success) {
    return NextResponse.json(
      { error: "Invalid framework or format parameter" },
      { status: 400 }
    );
  }

  const report = await complianceEngine.generateReport(fwParsed.data);
  const format = fmtParsed.data;

  if (format === "md") {
    const markdown = complianceEngine.formatReport(report, "md");
    return new NextResponse(markdown, {
      status: 200,
      headers: {
        "Content-Type": "text/markdown; charset=utf-8",
        "Content-Disposition": `attachment; filename="proofsec-compliance-${fwParsed.data.toLowerCase()}.md"`,
      },
    });
  }

  if (format === "html") {
    const html = complianceEngine.formatReport(report, "html");
    return new NextResponse(html, {
      status: 200,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Content-Disposition": `attachment; filename="proofsec-compliance-${fwParsed.data.toLowerCase()}.html"`,
      },
    });
  }

  return NextResponse.json({ success: true, report });
}
