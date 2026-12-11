/** One section of the inspector's report (D-082). */
export interface ReportSection {
  readonly title: string;
  readonly rows: readonly (readonly [string, string])[];
}

/** Parses the engine's report, `{ sections: [{ title, rows: [[label, value]] }] }`. Undefined when it does not match. */
export function parseReport(bytes: Uint8Array): readonly ReportSection[] | undefined {
  let data: unknown;
  try {
    data = JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    return undefined;
  }
  if (typeof data !== "object" || data === null || !("sections" in data)) return undefined;
  const { sections } = data;
  if (!Array.isArray(sections)) return undefined;
  const parsed: ReportSection[] = [];
  for (const section of sections) {
    const one = parseSection(section);
    if (one === undefined) return undefined;
    parsed.push(one);
  }
  return parsed;
}

function parseSection(section: unknown): ReportSection | undefined {
  if (typeof section !== "object" || section === null) return undefined;
  if (!("title" in section) || !("rows" in section)) return undefined;
  const { title, rows } = section;
  if (typeof title !== "string" || !Array.isArray(rows)) return undefined;
  const parsed: [string, string][] = [];
  for (const row of rows) {
    if (!Array.isArray(row) || row.length !== 2) return undefined;
    const label: unknown = row[0];
    const value: unknown = row[1];
    if (typeof label !== "string" || typeof value !== "string") return undefined;
    parsed.push([label, value]);
  }
  return { title, rows: parsed };
}

/** The report as plain text, for Copy report. */
export function reportText(fileName: string, sections: readonly ReportSection[]): string {
  const body = sections.map(
    ({ title, rows }) =>
      `${title}\n${rows.map(([label, value]) => `  ${label}: ${value}`).join("\n")}`,
  );
  return [`PDF inspector report: ${fileName}`, ...body].join("\n\n");
}
