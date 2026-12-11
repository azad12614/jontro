// The ZIP code (fflate) is about 9 KB gzipped, so it is not part of the page load. It loads with
// a dynamic import when the page is idle, together with the Worker, so it is there before any
// file arrives and the network log stays at 0 (D-052).
function importZip() {
  return import("@jontro/engine/zip");
}

let loading: ReturnType<typeof importZip> | undefined;

/** A failed load is forgotten, so the next call tries again instead of failing forever. */
export function loadZip(): ReturnType<typeof importZip> {
  loading ??= importZip().catch((error: unknown) => {
    loading = undefined;
    throw error;
  });
  return loading;
}
