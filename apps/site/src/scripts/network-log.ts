// Fills the network log (DESIGN.md, "Network Log") live from the browser's own request list.
// Plain DOM code, no React.
import {
  afterFileSummary,
  describeRequest,
  FILE_ADDED_EVENT,
  OFFLINE_PASS_EVENT,
  pageLoadSummary,
} from "@/lib/network-log";

/** Finds an element by id and checks its type. A missing element is a build bug, so it throws. */
function element<T extends HTMLElement>(id: string, type: new () => T): T {
  const found = document.getElementById(id);
  if (!(found instanceof type)) throw new Error(`Network log element #${id} is missing`);
  return found;
}

export function startNetworkLog(): void {
  const afterFile = element("network-log-after-file", HTMLElement);
  const pageLoad = element("network-log-page-load", HTMLSpanElement);
  const rows = element("network-log-rows", HTMLTableSectionElement);

  /** `performance.now()` when the first file was added, or undefined before that. */
  let fileAddedAt: number | undefined;
  /** The offline copy pass: when the page started it, and the URLs it asked for again. */
  let offlinePassAt: number | undefined;
  let offlinePassUrls = new Set<string>();
  let pageLoadCount = 0;
  let afterFileCount = 0;
  /** Chromium and Firefox deliver the page entry twice: buffered while loading, then complete. */
  let pageRowAdded = false;

  /** Page loads arrive as PerformanceNavigationTiming, a subclass of PerformanceResourceTiming. */
  function addRow(entry: PerformanceResourceTiming): void {
    if (entry instanceof PerformanceNavigationTiming) {
      if (pageRowAdded) return;
      pageRowAdded = true;
    }
    const isOfflineCopy =
      offlinePassAt !== undefined &&
      offlinePassUrls.has(entry.name) &&
      entry.startTime >= offlinePassAt;
    // An offline copy request counts by when the page asked: the pass never starts after a file.
    const askedAt = isOfflineCopy ? offlinePassAt : entry.startTime;
    const isAfterFile =
      fileAddedAt !== undefined && askedAt !== undefined && askedAt >= fileAddedAt;
    if (isAfterFile) afterFileCount++;
    else pageLoadCount++;

    const row = describeRequest(entry, location.origin);
    const tr = document.createElement("tr");
    tr.className = isAfterFile
      ? "border-t border-log-line font-semibold text-log-strong"
      : "border-t border-log-line";
    const kind = isOfflineCopy ? "offline copy" : row.what;
    const what = isAfterFile ? `${kind} (after you added a file)` : kind;
    for (const text of [row.method, row.address, row.owner, what]) {
      const td = document.createElement("td");
      // Hashed file names are long. Only the address may break, so the table fits its frame.
      td.className = text === row.address ? "px-4 py-1.5 break-all" : "px-4 py-1.5";
      td.textContent = text;
      tr.append(td);
    }
    rows.append(tr);
  }

  function updateSummary(): void {
    pageLoad.textContent = pageLoadSummary(pageLoadCount);
    afterFile.textContent = afterFileSummary(afterFileCount);
    afterFile.classList.toggle("text-log-ok", afterFileCount === 0);
    afterFile.classList.toggle("text-log-strong", afterFileCount > 0);
  }

  const observer = new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      if (entry instanceof PerformanceResourceTiming) addRow(entry);
    }
    updateSummary();
  });
  // `buffered` also delivers the requests made before this script ran, the page itself included.
  observer.observe({ type: "navigation", buffered: true });
  observer.observe({ type: "resource", buffered: true });

  addEventListener(OFFLINE_PASS_EVENT, (event) => {
    if (!(event instanceof CustomEvent) || !Array.isArray(event.detail)) return;
    const urls: unknown[] = event.detail;
    offlinePassAt = performance.now();
    offlinePassUrls = new Set(urls.filter((url) => typeof url === "string"));
  });
  addEventListener(FILE_ADDED_EVENT, () => {
    fileAddedAt ??= performance.now();
  });
  updateSummary();
}
