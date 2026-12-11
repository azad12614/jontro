import { describe, expect, test } from "bun:test";

import { afterFileSummary, describeRequest, pageLoadSummary } from "./network-log";

const ORIGIN = "https://jontro.example";

function resource(name: string, initiatorType: string) {
  return { name, entryType: "resource", initiatorType };
}

describe("describeRequest", () => {
  test("the page itself", () => {
    expect(
      describeRequest(
        {
          name: `${ORIGIN}/tools/merge-pdf/`,
          entryType: "navigation",
          initiatorType: "navigation",
        },
        ORIGIN,
      ),
    ).toEqual({
      method: "GET",
      address: "/tools/merge-pdf/ (this page)",
      owner: "this site",
      what: "document",
    });
  });

  test("own scripts, styles and fonts are GET loads from this site", () => {
    expect(describeRequest(resource(`${ORIGIN}/_astro/client.abc.js`, "script"), ORIGIN)).toEqual({
      method: "GET",
      address: "/_astro/client.abc.js",
      owner: "this site",
      what: "script",
    });
    expect(describeRequest(resource(`${ORIGIN}/_astro/barlow.woff2`, "css"), ORIGIN).what).toBe(
      "font",
    );
    expect(describeRequest(resource(`${ORIGIN}/_astro/index.css`, "link"), ORIGIN).what).toBe(
      "style",
    );
  });

  test("the analytics beacon and its page view report, host only", () => {
    expect(
      describeRequest(
        resource("https://static.cloudflareinsights.com/beacon.min.js/v1?token=x", "script"),
        ORIGIN,
      ),
    ).toEqual({
      method: "GET",
      address: "static.cloudflareinsights.com",
      owner: "Cloudflare",
      what: "script",
    });
    expect(
      describeRequest(resource("https://cloudflareinsights.com/cdn-cgi/rum?x=1", "fetch"), ORIGIN),
    ).toEqual({
      method: "POST",
      address: "cloudflareinsights.com",
      owner: "Cloudflare",
      what: "page view count, no file data",
    });
  });

  test("a fetch has an unknown method, and an unknown host is named, not hidden", () => {
    expect(describeRequest(resource("https://evil.example/upload", "fetch"), ORIGIN)).toEqual({
      method: "unknown",
      address: "evil.example",
      owner: "evil.example",
      what: "fetch",
    });
  });
});

describe("summaries", () => {
  test("claims 0 B sent only when there were no requests", () => {
    expect(afterFileSummary(0)).toBe("0 requests, 0 B sent");
    expect(afterFileSummary(1)).toBe("1 request, size unknown");
    expect(afterFileSummary(3)).toBe("3 requests, size unknown");
  });

  test("page load", () => {
    expect(pageLoadSummary(4)).toBe("Page load: 4 requests, none carry files");
    expect(pageLoadSummary(1)).toBe("Page load: 1 request, none carry files");
  });
});
