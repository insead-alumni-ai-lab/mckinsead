import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

const read = p => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");

function tsxFiles(dir) {
  return readdirSync(new URL(`../${dir}`, import.meta.url), {
    withFileTypes: true,
  }).flatMap(e =>
    e.isDirectory()
      ? tsxFiles(join(dir, e.name))
      : e.name.endsWith(".tsx")
        ? [join(dir, e.name)]
        : [],
  );
}

test("viewport allows zoom (no maximum-scale)", () => {
  assert.doesNotMatch(read("index.html"), /maximum-scale/);
});

test("no sub-12px arbitrary text sizes in the app UI", () => {
  for (const f of tsxFiles("src")) {
    assert.doesNotMatch(read(f), /text-\[(8|9|10|11)px\]/, f);
  }
});

test("global focus-visible and reduced-motion rules exist", () => {
  const css = read("src/index.css");
  assert.match(css, /:focus-visible/);
  assert.match(css, /prefers-reduced-motion/);
});

test("dashboard lists engagements before workflow/analytics", () => {
  const dash = read("src/pages/DashboardPage.tsx");
  assert.ok(
    dash.indexOf("{/* Engagements */}") <
      dash.indexOf("{/* Workflow Overview */}"),
  );
});

test("engagement stepper exposes current step to assistive tech", () => {
  assert.match(read("src/pages/EngagementPage.tsx"), /aria-current/);
});
