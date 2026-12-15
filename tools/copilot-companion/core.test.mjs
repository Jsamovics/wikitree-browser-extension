import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { buildPrompt } from "./core.mjs";

const fixture = JSON.parse(readFileSync(new URL("./fixture.json", import.meta.url), "utf8"));

test("builds a prompt from the synthetic fixture", () => {
  assert.match(buildPrompt(fixture), /Johan Testman/);
});

test("rejects data not marked synthetic", () => {
  assert.throws(() => buildPrompt({ ...fixture, synthetic: false }), /synthetic/);
});

test("rejects WikiTree/Geni references and URLs", () => {
  const bad = { ...fixture, profileA: { ...fixture.profileA, name: "https://www.wikitree.com/wiki/X-1" } };
  assert.throws(() => buildPrompt(bad), /URLs/);
});
