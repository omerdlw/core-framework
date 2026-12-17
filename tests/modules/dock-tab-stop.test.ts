import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { getDockTabStop } from "../../src/modules/dock/stack/focus.ts";

const controls = ["filter", "close"];
const surface = ["search", "row"];

describe("getDockTabStop", () => {
  test("Tab loops from the surface to its controls and back", () => {
    assert.equal(getDockTabStop(controls, surface, "row", false), "filter");
    assert.equal(getDockTabStop(controls, surface, "close", false), "search");
    assert.equal(getDockTabStop(controls, surface, "filter", false), null);
  });

  test("Shift+Tab goes the same loop backwards", () => {
    assert.equal(getDockTabStop(controls, surface, "search", true), "close");
    assert.equal(getDockTabStop(controls, surface, "filter", true), "row");
    assert.equal(getDockTabStop(controls, surface, null, true, true), "close");
  });

  test("a surface without controls wraps inside itself", () => {
    assert.equal(getDockTabStop([], surface, "row", false), "search");
    assert.equal(getDockTabStop([], surface, "search", true), "row");
  });
});
