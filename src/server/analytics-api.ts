import { getAuthenticatedUser } from "./auth";
import {
  canAccessAnalyticsReport,
  createAnalyticsReport,
  deleteAnalyticsReport,
  formatAnalyticsReportCsv,
  getAnalyticsReportById,
  listScopedAnalyticsReports,
} from "./analytics-engine";

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function err(message: string, status = 400): Response {
  return json({ error: message }, status);
}

export async function handleAnalyticsApiRequest(
  request: Request,
  url: URL,
  method: string,
): Promise<Response | null> {
  const pathname = url.pathname;
  if (!pathname.startsWith("/api/analytics/")) return null;

  const user = getAuthenticatedUser(request);

  if (pathname === "/api/analytics/reports" && method === "GET") {
    return json({ reports: listScopedAnalyticsReports(user) });
  }

  if (pathname === "/api/analytics/reports" && method === "POST") {
    const body = (await request.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body || typeof body["videoId"] !== "string" || !body["videoId"].trim()) {
      return err("videoId is required.", 400);
    }

    try {
      const report = createAnalyticsReport(body["videoId"].trim(), user, {
        selectedTone: typeof body["selectedTone"] === "string" ? body["selectedTone"] : undefined,
        selfReportedMood:
          typeof body["selfReportedMood"] === "string" ? body["selfReportedMood"] : undefined,
        audienceFeedback:
          typeof body["audienceFeedback"] === "string" ? body["audienceFeedback"] : undefined,
        communicationPreference:
          typeof body["communicationPreference"] === "string"
            ? (body["communicationPreference"] as never)
            : undefined,
        learningPreference:
          typeof body["learningPreference"] === "string"
            ? (body["learningPreference"] as never)
            : undefined,
        confidenceRatings:
          body["confidenceRatings"] && typeof body["confidenceRatings"] === "object"
            ? (body["confidenceRatings"] as Record<string, number>)
            : undefined,
        userNotes: typeof body["userNotes"] === "string" ? body["userNotes"] : undefined,
        bodyMetrics:
          body["bodyMetrics"] && typeof body["bodyMetrics"] === "object"
            ? (body["bodyMetrics"] as Record<string, unknown>)
            : undefined,
      });
      return json({ success: true, report }, 201);
    } catch (e) {
      const msg = e instanceof Error ? e.message : "Failed to generate analytics report.";
      if (msg.startsWith("FORBIDDEN")) return err(msg, 403);
      if (msg.includes("not found")) return err(msg, 404);
      return err(msg, 400);
    }
  }

  const exportMatch = pathname.match(/^\/api\/analytics\/reports\/([^/]+)\/export$/);
  if (exportMatch && exportMatch[1] && method === "GET") {
    const report = getAnalyticsReportById(exportMatch[1]);
    if (!report) return err("Report not found.", 404);
    if (!canAccessAnalyticsReport(user, report)) {
      return err("Forbidden: Private analytics report.", 403);
    }
    const format = url.searchParams.get("format") === "csv" ? "csv" : "json";
    if (format === "csv") {
      return new Response(formatAnalyticsReportCsv(report), {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="analytics-${report.id}.csv"`,
        },
      });
    }
    return new Response(JSON.stringify(report, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Content-Disposition": `attachment; filename="analytics-${report.id}.json"`,
      },
    });
  }

  const reportMatch = pathname.match(/^\/api\/analytics\/reports\/([^/]+)$/);
  if (reportMatch && reportMatch[1]) {
    const reportId = reportMatch[1];
    const report = getAnalyticsReportById(reportId);
    if (!report) return err("Report not found.", 404);

    if (method === "GET") {
      if (!canAccessAnalyticsReport(user, report)) {
        return err("Forbidden: Private analytics report.", 403);
      }
      return json({ report });
    }

    if (method === "DELETE") {
      try {
        const deleted = deleteAnalyticsReport(reportId, user);
        return json({ success: deleted, id: reportId });
      } catch {
        return err("Forbidden: You cannot delete another user's private report.", 403);
      }
    }
  }

  return err(`Analytics endpoint not found: ${method} ${pathname}`, 404);
}
