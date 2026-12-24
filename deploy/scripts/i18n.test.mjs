// Sprint 18 i18n guardrails: FR/EN key parity in every namespace,
// every t("...") key used in src exists in the English dictionary,
// no gate jargon (G1-G5) left in UI strings, toggle + persistence wired.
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

const NAMESPACES = ["common", "public", "dashboard", "engagement", "panels", "settingsAdmin"];

/** Extract the keys of one language block from a locale file. */
function keysFor(source, lang) {
  const start = source.indexOf(`${lang}: {`);
  assert.ok(start >= 0, `missing ${lang} block`);
  const rest = source.slice(start);
  const end = lang === "en" ? rest.indexOf("\n  fr: {") : rest.length;
  const block = rest.slice(0, end);
  return [...block.matchAll(/"([a-zA-Z0-9_.]+)":/g)].map(m => m[1]);
}

function allEnglishKeys() {
  const keys = new Set();
  for (const ns of NAMESPACES) {
    for (const k of keysFor(read(`src/i18n/locales/${ns}.ts`), "en")) keys.add(k);
  }
  return keys;
}

test("every namespace has identical FR and EN key sets", () => {
  for (const ns of NAMESPACES) {
    const src = read(`src/i18n/locales/${ns}.ts`);
    const en = keysFor(src, "en").sort();
    const fr = keysFor(src, "fr").sort();
    assert.deepEqual(fr, en, `${ns}: FR/EN key mismatch`);
    assert.equal(new Set(en).size, en.length, `${ns}: duplicate EN keys`);
  }
});

test("dictionaries are substantial in both languages", () => {
  const total = allEnglishKeys().size;
  assert.ok(total >= 400, `only ${total} translation keys`);
});

test("every t() key used in src exists in the dictionary", () => {
  const known = allEnglishKeys();
  const missing = [];
  for (const f of walk(join(root, "src"))) {
    if (!/\.tsx?$/.test(f) || f.includes("/i18n/")) continue;
    const src = readFileSync(f, "utf8");
    for (const m of src.matchAll(/\bt\("([a-zA-Z0-9_.]+)"/g)) {
      if (!known.has(m[1])) missing.push(`${f.split("/src/")[1]}: ${m[1]}`);
    }
  }
  assert.deepEqual(missing, [], `unknown t() keys:\n${missing.join("\n")}`);
});

test("no gate jargon in UI strings", () => {
  for (const ns of NAMESPACES) {
    const src = read(`src/i18n/locales/${ns}.ts`);
    assert.ok(!/"[^"]*\bG[1-5]\b[^"]*"/.test(src), `${ns} still mentions G1-G5`);
  }
});

test("language toggle persists locally and to the user profile", () => {
  const provider = read("src/i18n/index.tsx");
  assert.match(provider, /mckinsead-lang/);
  assert.match(provider, /uiLanguage/);
  assert.match(provider, /navigator\.language/);
  assert.match(read("src/components/LanguageToggle.tsx"), /aria-pressed/);
  assert.match(read("src/App.tsx"), /LanguageProvider/);
});
