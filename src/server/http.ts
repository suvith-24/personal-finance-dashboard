import "server-only";
import { CSV_BOM } from "@/lib/csv";

/** A CSV download. Personal data, so it is never stored by shared caches. */
export function csvResponse(csv: string, filename: string): Response {
  return new Response(CSV_BOM + csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "private, no-store",
    },
  });
}

export function unauthorizedResponse(): Response {
  return Response.json(
    { error: "Your session has expired. Sign in again to export your data." },
    { status: 401, headers: { "Cache-Control": "no-store" } },
  );
}

/** URL search params as the record shape the filter parsers accept. */
export function searchParamsRecord(params: URLSearchParams): Record<string, string | string[]> {
  const record: Record<string, string | string[]> = {};
  for (const key of new Set(params.keys())) {
    const values = params.getAll(key);
    record[key] = values.length === 1 ? values[0]! : values;
  }
  return record;
}
