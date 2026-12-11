import { CATEGORIES, type Tool, type ToolCategory, TOOLS } from "./tools";

export interface ResultGroup {
  readonly category: ToolCategory;
  readonly label: string;
  readonly tools: readonly Tool[];
}

/**
 * The header search (DESIGN.md, Navigation). A tool matches when every word of the query appears
 * in its name or description. Tools whose name matches come first. Results are grouped by
 * category, in registry order, and empty groups are left out.
 */
export function searchTools(query: string, tools: readonly Tool[] = TOOLS): ResultGroup[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];

  const inName = (tool: Tool): boolean => {
    const name = tool.name.toLowerCase();
    return words.every((word) => name.includes(word));
  };
  const matches = tools.filter((tool) => {
    const text = `${tool.name} ${tool.description}`.toLowerCase();
    return words.every((word) => text.includes(word));
  });
  const ranked = [...matches.filter(inName), ...matches.filter((tool) => !inName(tool))];

  return CATEGORIES.map(({ id, label }) => ({
    category: id,
    label,
    tools: ranked.filter((tool) => tool.category === id),
  })).filter((group) => group.tools.length > 0);
}
