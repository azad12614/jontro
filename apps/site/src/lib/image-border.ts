// Border and rounded corners (M3 step 7): the slider ranges and the starting frame for an image.

/** The slider ranges for an image: a border up to a quarter of its short side (at most 1000 px), and
 * a radius up to half the short side of the framed image, which makes the short sides fully round. */
export function frameLimits(width: number, height: number, border: number) {
  const short = Math.min(width, height);
  return {
    border: Math.max(1, Math.min(1000, Math.round(short / 4))),
    radius: Math.max(1, Math.floor((short + 2 * border) / 2)),
  };
}

/** A visible start: a border of 3% of the short side, corners of 5%, white. */
export function startingFrame(width: number, height: number) {
  const short = Math.min(width, height);
  return {
    border: Math.round(short * 0.03),
    colour: "#ffffff",
    radius: Math.round(short * 0.05),
  } as const;
}
