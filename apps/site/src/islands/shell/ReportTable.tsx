import { labelText } from "@/islands/shell/styles";

/**
 * A report as label and value rows under a caption (DESIGN.md, Report): the PDF inspector, and the
 * hidden data of Remove PDF metadata and Remove photo metadata.
 */
export function ReportTable({
  title,
  rows,
}: {
  readonly title: string;
  readonly rows: readonly (readonly [string, string])[];
}) {
  return (
    <table className="w-full border-2 border-line bg-sunk text-[0.9375rem]">
      <caption className={`pb-2 text-left ${labelText}`}>{title}</caption>
      <tbody>
        {rows.map(([label, value]) => (
          <tr key={label} className="border-t border-line-soft first:border-t-0">
            <th scope="row" className="w-2/5 px-4 py-2.5 text-left font-semibold text-ink">
              {label}
            </th>
            <td className="px-4 py-2.5 font-data break-all text-ink">{value}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
