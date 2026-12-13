import { describe, expect, test } from "bun:test";

import { describeRequest, logCounts, logStatus, runProof } from "./network-log";

const ORIGIN = "https://jontro.example";

function resource(name: string, initiatorType: string) {
  return { name, entryType: "resource", initiatorType };
}

describe("describeRequest", () => {
  test("the page itself", () => {
    expect(
      describeRequest(
        {
          name: `${ORIGIN}/pdf/merge-pdf/`,
          entryType: "navigation",
          initiatorType: "navigation",
        },
        ORIGIN,
      ),
    ).toEqual({
      method: "GET",
      address: "/pdf/merge-pdf/ (this page)",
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
  test("the closed log shows the promise while nothing happened after a file", () => {
    expect(logStatus(0)).toBe("Your files have not left this device");
    expect(logStatus(1)).toBe("The page made 1 request after you added a file");
    expect(logStatus(3)).toBe("The page made 3 requests after you added a file");
  });

  test("the open log counts both parts and claims no size", () => {
    expect(logCounts(4, 0)).toBe(
      "Loading this page: 4 requests, none carry your files. After you added a file: 0 requests.",
    );
    expect(logCounts(1, 1)).toBe(
      "Loading this page: 1 request, none carry your files. After you added a file: 1 request.",
    );
  });

  test("the Done panel says how many requests the run made", () => {
    expect(runProof(0)).toBe("0 requests while it ran. Your file did not leave this device.");
    expect(runProof(2)).toBe("2 requests while it ran. The network log lists them.");
  });
});
