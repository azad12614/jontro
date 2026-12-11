import { expect, test } from "bun:test";

import { parseReport, reportText } from "./inspector";

const bytes = (value: unknown): Uint8Array => new TextEncoder().encode(JSON.stringify(value));

test("the report is parsed strictly and copied as plain text", () => {
  const sections = parseReport(
    bytes({
      sections: [
        {
          title: "File",
          rows: [
            ["Pages", "2"],
            ["Size", "1 KB"],
          ],
        },
      ],
    }),
  );
  expect(sections).toEqual([
    {
      title: "File",
      rows: [
        ["Pages", "2"],
        ["Size", "1 KB"],
      ],
    },
  ]);
  for (const bad of [
    { sections: [{ title: "File", rows: [["Pages"]] }] },
    { sections: [{ title: 1, rows: [] }] },
    { sections: {} },
    {},
  ]) {
    expect(parseReport(bytes(bad))).toBeUndefined();
  }
  expect(reportText("a.pdf", sections ?? [])).toBe(
    "PDF inspector report: a.pdf\n\nFile\n  Pages: 2\n  Size: 1 KB",
  );
});
