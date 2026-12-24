// Sprint 17 identity guardrails: one signature ink, self-hosted type,
// Lucide only, no emojis in the onboarding/dashboard UI.
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import test from "node:test";

const root = new URL("..", import.meta.url).pathname;
const read = p => readFileSync(join(root, p), "utf8");

function walk(dir) {
  return readdirSync(dir).flatMap(name => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

test("no FontAwesome CDN or fa- classes remain", () => {
  assert.ok(!read("index.html").includes("font-awesome"));
  for (const f of walk(join(root, "src"))) {
    if (!/\.(tsx|ts|css)$/.test(f)) continue;
    const src = readFileSync(f, "utf8");
    assert.ok(!src.includes("fa-solid"), `${f} still uses FontAwesome`);
    assert.ok(!src.includes("FaIcon"), `${f} still references FaIcon`);
  }
});

test("signature ink and brass tokens drive light and dark themes", () => {
  const css = read("src/index.css");
  assert.match(css, /--ink: oklch\(0\.29 0\.045 195\)/);
  assert.match(css, /--brass:/);
  assert.match(css, /--primary: var\(--ink\)/);
  assert.match(css, /--sidebar: oklch\(0\.24 0\.04 198\)/);
  assert.match(css, /--font-display: 'Fraunces Variable'/);
  assert.match(css, /--font-sans: 'Inter Variable'/);
});

test("fonts are self-hosted via Fontsource, no dead requests", () => {
  const main = read("src/main.tsx");
  assert.match(main, /@fontsource-variable\/fraunces/);
  assert.match(main, /@fontsource-variable\/inter/);
  assert.ok(!read("index.html").includes("fonts.googleapis"));
});

test("export defaults align on the cabinet ink", () => {
  for (const f of [
    "src/components/engagement/marpDeck.ts",
    "src/components/engagement/ExportPanel.tsx",
    "src/components/engagement/MemoPanel.tsx",
    "src/components/engagement/ActionPlanPanel.tsx",
    "src/pages/SettingsPage.tsx",
  ]) {
    assert.ok(!read(f).includes("#1a237e"), `${f} still defaults to old navy`);
  }
  assert.match(read("src/components/engagement/marpDeck.ts"), /#0c3b3c/);
  assert.match(read("src/components/engagement/strategyPptx.ts"), /0C3B3C/);
});

test("no emojis in dashboard onboarding UI", () => {
  const dash = read("src/pages/DashboardPage.tsx");
  assert.ok(
    !/[\u{1F000}-\u{1FAFF}]/u.test(dash),
    "DashboardPage still contains emoji",
  );
});
