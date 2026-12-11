/**
 * "Never a bigger file" (D-037): where size is the goal, an output that is not smaller than the
 * original is dropped, and the original is kept. The tool then says so.
 */
export type SizeChoice =
  | { readonly kept: "output"; readonly bytes: Uint8Array<ArrayBuffer> }
  | { readonly kept: "original"; readonly bytes: Uint8Array<ArrayBuffer> };

export function preferSmaller(
  original: Uint8Array<ArrayBuffer>,
  output: Uint8Array<ArrayBuffer>,
): SizeChoice {
  return output.byteLength < original.byteLength
    ? { kept: "output", bytes: output }
    : { kept: "original", bytes: original };
}
