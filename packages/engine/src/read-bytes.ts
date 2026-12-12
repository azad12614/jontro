/**
 * The bytes of a picked file, or undefined when the browser cannot read it: the file was moved or
 * deleted after it was picked, its drive was removed, or access was taken away.
 */
export async function readBytes(blob: Blob): Promise<Uint8Array<ArrayBuffer> | undefined> {
  try {
    return new Uint8Array(await blob.arrayBuffer());
  } catch {
    return undefined;
  }
}
