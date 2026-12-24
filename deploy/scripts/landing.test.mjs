import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

// Sprint 24 landing that converts: honest proof only, real pricing,
// journey/templates/sample/pricing/FAQ, SEO/OG, FR/EN parity.
const landing = readFileSync(new URL("../src/pages/LandingPage.tsx", import.meta.url), "utf8");
const pub = readFileSync(new URL("../src/i18n/locales/public.ts", import.meta.url), "utf8");
const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");

test("hero promises a clear problem with labelled SCQ sample", () => {
  assert.match(pub, /can't describe the problem/);
  assert.match(pub, /ne savent pas décrire le problème/);
  assert.match(landing, /scqSituation/);
  assert.match(landing, /scqComplications/);
  assert.match(landing, /scqQuestions/);
  assert.match(landing, /scqCardSample/);
});

test("journey covers interview to committee, templates from source", () => {
  for (let n = 1; n <= 6; n++) {
    assert.match(pub, new RegExp(`public\\.journey${n}Title`));
    assert.match(pub, new RegExp(`public\\.journey${n}Desc`));
  }
  assert.match(landing, /DECISION_TEMPLATES\.map/);
  assert.match(pub, /Partner review/);
  assert.match(pub, /90-day plan and committee/);
});

test("pricing is the real offer: 3 free, Founder 49", () => {
  assert.match(pub, /3 engagements free/);
  assert.match(pub, /3 missions gratuites/);
  assert.match(pub, /"public\.planFounderPrice": "€49"/);
  assert.match(pub, /"public\.planFounderPrice": "49 €"/);
  assert.match(landing, /id="pricing"/);
});

test("FAQ present, no invented proof", () => {
  for (let n = 1; n <= 6; n++) {
    assert.match(pub, new RegExp(`public\\.faq${n}Q`));
    assert.match(pub, new RegExp(`public\\.faq${n}A`));
  }
  assert.doesNotMatch(landing + pub, /testimonial|trusted by|customers love|★|5\/5/i);
  assert.match(landing, /common\.sample/);
});

test("SEO, OG, hreflang and structured data", () => {
  for (const needle of ["og:title", "og:description", "og:locale", "twitter:card", "canonical", "hreflang=\"fr\"", "SoftwareApplication", "mckinsead.com"]) {
    assert.ok(html.includes(needle), needle);
  }
  assert.match(landing, /public\.metaTitle/);
  assert.match(landing, /public\.metaDescription/);
});

test("accessibility: labelled sections, native FAQ, focusable templates", () => {
  assert.match(landing, /aria-labelledby="journey-title"/);
  assert.match(landing, /<details/);
  assert.match(landing, /focus-visible:ring-2/);
  assert.doesNotMatch(landing, /INSEAD Alumni AI Lab/);
});
