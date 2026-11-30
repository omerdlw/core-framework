import assert from "node:assert/strict";
import { describe, test } from "node:test";

import {
  cn,
  compileRecipe,
  createCn,
  defineRecipe,
  extendRecipe,
  resolveRecipe,
} from "../../src/foundation/recipes/index.ts";

const tidy = (classes: unknown[]) =>
  classes
    .flat(Infinity as 1)
    .filter(Boolean)
    .join(" ");

const chip = defineRecipe({
  base: "chip",
  variants: {
    tone: { quiet: "q", loud: "l" },
    round: { true: "r", false: "" },
  },
  compoundVariants: [{ tone: "loud", round: true, class: "glow" }],
  defaultVariants: { tone: "quiet", round: false },
});

describe("resolveRecipe", () => {
  test("base, defaults, then the caller's class", () => {
    assert.equal(tidy(resolveRecipe(chip, { className: "x" })), "chip q x");
  });

  test("booleans select the true/false keys, compounds match", () => {
    assert.equal(
      tidy(resolveRecipe(chip, { tone: "loud", round: true })),
      "chip l r glow",
    );
  });

  test("null turns a variant off; undefined takes the default", () => {
    assert.equal(tidy(resolveRecipe(chip, { tone: null })), "chip");
    assert.equal(tidy(resolveRecipe(chip, { tone: undefined })), "chip q");
  });

  test("compound arrays match any listed value", () => {
    const def = defineRecipe({
      variants: { size: { sm: "", md: "", lg: "" } },
      compoundVariants: [{ size: ["sm", "md"], class: "small" }],
    });
    assert.equal(tidy(resolveRecipe(def, { size: "md" })), "small");
    assert.equal(tidy(resolveRecipe(def, { size: "lg" })), "");
  });
});

describe("extendRecipe", () => {
  test("appends classes and adds variant values", () => {
    const next = extendRecipe(chip, {
      base: "brand",
      variants: { tone: { loud: "louder", neon: "n" } },
      defaultVariants: { tone: "neon" },
    });
    assert.equal(tidy(resolveRecipe(next)), "chip brand n");
    assert.equal(
      tidy(resolveRecipe(next, { tone: "loud" })),
      "chip brand l louder",
    );
  });

  test("adds a whole new variant", () => {
    const next = extendRecipe(chip, {
      variants: { elevated: { true: "shadow" } },
    });
    assert.equal(
      tidy(resolveRecipe(next, { elevated: true })),
      "chip q shadow",
    );
  });

  test("reset keeps only the override", () => {
    const next = extendRecipe(chip, { reset: true, base: "mine" });
    assert.equal(tidy(resolveRecipe(next, { tone: "loud" })), "mine");
  });
});

describe("cn", () => {
  test("joins classes, drops falsy values and lets later Tailwind classes win", () => {
    assert.equal(cn("a", false, null, "b"), "a b");
    assert.equal(cn("px-2 py-1", "px-4"), "py-1 px-4");
    assert.equal(cn({ on: true, off: false }), "on");
  });
});

describe("createCn", () => {
  test("knows no vocabulary of its own", () => {
    const cn = createCn();
    assert.equal(cn("type-body", "type-meta"), "type-body type-meta");
    assert.equal(
      cn("rounded-card", "rounded-full"),
      "rounded-card rounded-full",
    );
  });

  test("merges whole app class names in a group", () => {
    const cn = createCn({
      classGroups: { "font-size": ["type-body", "type-meta"] },
      theme: { radius: ["card"] },
    });
    assert.equal(cn("type-body", "type-meta"), "type-meta");
    assert.equal(cn("text-sm", "type-meta"), "type-meta");
    assert.equal(cn("rounded-card", "rounded-full"), "rounded-full");
  });

  test("learns the app's tokens", () => {
    const plain = createCn();
    const app = createCn({ theme: { spacing: ["fib-3"] } });
    assert.equal(plain("p-fib-3", "p-2"), "p-fib-3 p-2");
    assert.equal(app("p-fib-3", "p-2"), "p-2");
  });
});

describe("compileRecipe", () => {
  test("a compiled recipe exposes its data", () => {
    const recipe = compileRecipe(chip, createCn());
    assert.equal(recipe.def, chip);
    assert.equal(recipe({ tone: "loud" }), "chip l");
  });
});
