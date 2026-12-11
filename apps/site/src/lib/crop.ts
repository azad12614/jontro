/** Top, right, bottom, left: shares (0 to 1) of the page as shown (D-079). */
export type Sides = readonly [number, number, number, number];

export type Side = 0 | 1 | 2 | 3;

export const NO_CROP: Sides = [0, 0, 0, 0];

/** The engine keeps at least a tenth of the page each way. */
const MAX_CROP = 0.9;
const SIDE_NAMES = ["top", "right", "bottom", "left"] as const;

/** Moves one side to `value`, kept from 0 and short of its opposite side. Rounded to 0.1%. */
export function moveSide(sides: Sides, side: Side, value: number): Sides {
  const opposite = sides[(side + 2) % 4] ?? 0;
  const moved = Math.round(Math.min(Math.max(value, 0), MAX_CROP - opposite) * 1000) / 1000;
  const [top, right, bottom, left] = sides;
  return [
    side === 0 ? moved : top,
    side === 1 ? moved : right,
    side === 2 ? moved : bottom,
    side === 3 ? moved : left,
  ];
}

export function sideName(side: Side): (typeof SIDE_NAMES)[number] {
  return SIDE_NAMES[side];
}

/** "Cut: top 10%, right 0%, bottom 5%, left 0%." */
export function cropSummary(sides: Sides): string {
  const parts = sides.map(
    (share, side) => `${SIDE_NAMES[side] ?? ""} ${String(Math.round(share * 100))}%`,
  );
  return `Cut: ${parts.join(", ")}.`;
}

/** The crop run's options. Exceptions for pages no longer chosen are left out. */
export function cropOptions(
  pages: string,
  crop: Sides,
  exceptions: ReadonlyMap<number, Sides>,
  chosen: ReadonlySet<number>,
): { pages: string; mode: "crop"; crop: Sides; exceptions: { page: number; crop: Sides }[] } {
  const own = [...exceptions]
    .filter(([page]) => chosen.has(page))
    .sort(([a], [b]) => a - b)
    .map(([page, sides]) => ({ page, crop: sides }));
  return { pages, mode: "crop", crop, exceptions: own };
}

/** True when the run would cut something. */
export function cutsSomething(options: ReturnType<typeof cropOptions>): boolean {
  const cuts = (sides: Sides): boolean => sides.some((share) => share > 0);
  return cuts(options.crop) || options.exceptions.some(({ crop }) => cuts(crop));
}
