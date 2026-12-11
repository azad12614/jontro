// The network log (DESIGN.md, "Network Log"): every request the page makes, read from the browser's
// Resource Timing list (D-051). The closed log shows one plain line, the numbers are inside (D-055).

/** The drop zone sends this event on `window` when the user adds a file (M1 step 3c). */
export const FILE_ADDED_EVENT = "jontro:file-added";

/**
 * The offline script sends this on `window`, with the URLs as `detail`, just before it asks again
 * for the page's own files (M1 step 8). The log counts those requests by when the page asked for
 * them, because some browsers (WebKit) stamp a request's start when it is sent, which can be after
 * a file arrived even though the page asked before.
 */
export const OFFLINE_PASS_EVENT = "jontro:offline-pass";

/** The fields of a PerformanceResourceTiming or PerformanceNavigationTiming entry the log uses. */
export interface RequestEntry {
  readonly name: string;
  readonly entryType: string;
  readonly initiatorType: string;
}

export interface LogRow {
  readonly method: string;
  readonly address: string;
  readonly owner: string;
  readonly what: string;
}

const ANALYTICS_HOST = "cloudflareinsights.com";

function isAnalyticsHost(host: string): boolean {
  return host === ANALYTICS_HOST || host.endsWith(`.${ANALYTICS_HOST}`);
}

function kindFromPath(pathname: string, initiatorType: string): string {
  if (/\.m?js$/.test(pathname)) return "script";
  if (pathname.endsWith(".css")) return "style";
  if (/\.woff2?$/.test(pathname)) return "font";
  if (/\.(png|jpe?g|webp|gif|svg|ico|avif)$/.test(pathname)) return "image";
  return initiatorType === "xmlhttprequest" ? "fetch" : initiatorType;
}

export function describeRequest(entry: RequestEntry, pageOrigin: string): LogRow {
  const url = new URL(entry.name);
  const sameSite = url.origin === pageOrigin;
  const owner = sameSite
    ? "this site"
    : isAnalyticsHost(url.hostname)
      ? "Cloudflare"
      : url.hostname;
  const address = sameSite ? url.pathname : url.hostname;

  if (entry.entryType === "navigation") {
    return { method: "GET", address: `${url.pathname} (this page)`, owner, what: "document" };
  }
  // Cloudflare Web Analytics reports the page view with a POST to /cdn-cgi/rum.
  if (isAnalyticsHost(url.hostname) && url.pathname.startsWith("/cdn-cgi/rum")) {
    return { method: "POST", address, owner, what: "page view count, no file data" };
  }
  const what = kindFromPath(url.pathname, entry.initiatorType);
  // Resource Timing does not report the method. Only these loads are always GET.
  const alwaysGet = ["script", "style", "font", "image"].includes(what);
  const method = entry.initiatorType === "beacon" ? "POST" : alwaysGet ? "GET" : "unknown";
  return { method, address, owner, what };
}

function plural(count: number, word: string): string {
  return `${String(count)} ${word}${count === 1 ? "" : "s"}`;
}

/**
 * The one line a closed log shows (D-055). Plain words, no numbers while nothing happened after a
 * file. Requests made before any file exists cannot carry one, so they never change this line.
 */
export function logStatus(afterFileCount: number): string {
  return afterFileCount === 0
    ? "Your files have not left this device"
    : `The page made ${plural(afterFileCount, "request")} after you added a file`;
}

/** The counts inside the open log. The browser never reports bytes sent, so no size is claimed. */
export function logCounts(pageLoadCount: number, afterFileCount: number): string {
  return `Loading this page: ${plural(pageLoadCount, "request")}, none carry your files. After you added a file: ${plural(afterFileCount, "request")}.`;
}
