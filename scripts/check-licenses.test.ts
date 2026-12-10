import { describe, expect, test } from "bun:test";

import { DEV_ALLOWED, SHIPPED_ALLOWED, isAllowed, licenseFromManifest } from "./check-licenses";

describe("isAllowed", () => {
  test("accepts a single allowed ID", () => {
    expect(isAllowed("MIT", SHIPPED_ALLOWED)).toBe(true);
    expect(isAllowed("OFL-1.1", SHIPPED_ALLOWED)).toBe(true);
  });

  test("rejects GPL and AGPL in both lists", () => {
    for (const id of ["GPL-3.0-only", "GPL-2.0-or-later", "AGPL-3.0-only"]) {
      expect(isAllowed(id, SHIPPED_ALLOWED)).toBe(false);
      expect(isAllowed(id, DEV_ALLOWED)).toBe(false);
    }
  });

  test("keeps build-only licenses out of shipped code (D-039, D-040)", () => {
    for (const id of ["MPL-2.0", "LGPL-3.0-or-later", "CC-BY-4.0"]) {
      expect(isAllowed(id, DEV_ALLOWED)).toBe(true);
      expect(isAllowed(id, SHIPPED_ALLOWED)).toBe(false);
    }
  });

  test("OR passes when one choice is allowed", () => {
    expect(isAllowed("(MIT OR GPL-3.0-only)", SHIPPED_ALLOWED)).toBe(true);
    expect(isAllowed("GPL-3.0-only OR AGPL-3.0-only", SHIPPED_ALLOWED)).toBe(false);
  });

  test("AND passes only when every part is allowed", () => {
    expect(isAllowed("MIT AND Zlib", SHIPPED_ALLOWED)).toBe(true);
    expect(isAllowed("MIT AND GPL-3.0-only", SHIPPED_ALLOWED)).toBe(false);
  });

  test("fails safe on shapes it does not read", () => {
    expect(isAllowed("(MIT AND Zlib) OR Apache-2.0", SHIPPED_ALLOWED)).toBe(false); // Mixed operators.
    expect(isAllowed("Apache-2.0 WITH LLVM-exception", SHIPPED_ALLOWED)).toBe(false); // WITH clause.
    expect(isAllowed("mit or gpl-3.0", SHIPPED_ALLOWED)).toBe(false); // Not SPDX case.
    expect(isAllowed("", SHIPPED_ALLOWED)).toBe(false);
  });
});

describe("licenseFromManifest", () => {
  test("reads the license string", () => {
    expect(licenseFromManifest({ license: "MIT" })).toBe("MIT");
  });

  test("reads the old object form", () => {
    expect(licenseFromManifest({ license: { type: "ISC" } })).toBe("ISC");
  });

  test("joins the old licenses array with OR", () => {
    expect(licenseFromManifest({ licenses: [{ type: "MIT" }, { type: "Apache-2.0" }] })).toBe(
      "MIT OR Apache-2.0",
    );
  });

  test("returns undefined when the license is missing or malformed", () => {
    expect(licenseFromManifest({})).toBeUndefined();
    expect(licenseFromManifest({ license: 42 })).toBeUndefined();
    expect(licenseFromManifest({ licenses: [{ type: "MIT" }, { name: "x" }] })).toBeUndefined();
  });
});
