/** Organize pages (D-073): the plan the page edits and the engine runs. */

export type Rotation = 0 | 90 | 180 | 270;

/** One page of the new PDF. `key` stays with it through moves; `page` is the source page. */
export interface PlanPage {
  readonly key: number;
  readonly page: number;
  readonly rotation: Rotation;
}

/** The file as it is: every page once, in order, unturned. Keys start at 1. */
export function startPlan(pageCount: number): PlanPage[] {
  return Array.from({ length: pageCount }, (_, index) => ({
    key: index + 1,
    page: index + 1,
    rotation: 0,
  }));
}

/** Turns the chosen pages a quarter turn: 90 is clockwise, -90 counter-clockwise. */
export function turn(
  plan: readonly PlanPage[],
  chosen: ReadonlySet<number>,
  by: 90 | -90,
): PlanPage[] {
  return plan.map((item) => {
    if (!chosen.has(item.key)) return item;
    const rotation = (item.rotation + by + 360) % 360;
    return {
      ...item,
      rotation: rotation === 90 || rotation === 180 || rotation === 270 ? rotation : 0,
    };
  });
}

/** Puts a copy right after each chosen page. Copies get new keys and are not chosen. */
export function duplicate(plan: readonly PlanPage[], chosen: ReadonlySet<number>): PlanPage[] {
  let nextKey = Math.max(0, ...plan.map((item) => item.key)) + 1;
  return plan.flatMap((item) =>
    chosen.has(item.key) ? [item, { ...item, key: nextKey++ }] : [item],
  );
}

/** Takes out the chosen pages. A plan never ends up empty: deleting every page changes nothing. */
export function remove(plan: readonly PlanPage[], chosen: ReadonlySet<number>): PlanPage[] {
  const kept = plan.filter((item) => !chosen.has(item.key));
  return kept.length === 0 ? [...plan] : kept;
}

/**
 * Moves the chosen pages, in their current order, so the first lands at `position` (from 1) of the
 * new list. A position past the end puts them last.
 */
export function moveTo(
  plan: readonly PlanPage[],
  chosen: ReadonlySet<number>,
  position: number,
): PlanPage[] {
  const moving = plan.filter((item) => chosen.has(item.key));
  const rest = plan.filter((item) => !chosen.has(item.key));
  const at = Math.min(Math.max(position - 1, 0), rest.length);
  return [...rest.slice(0, at), ...moving, ...rest.slice(at)];
}

/** What the engine gets: the source page and the turn of each page, in the new order. */
export function planOptions(plan: readonly PlanPage[]): {
  readonly pages: readonly { readonly page: number; readonly rotation: Rotation }[];
} {
  return { pages: plan.map(({ page, rotation }) => ({ page, rotation })) };
}
