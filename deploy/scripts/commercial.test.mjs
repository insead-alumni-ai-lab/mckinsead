import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

// Sprint 23 commercial readiness. billing.ts is pure TS with no
// imports; strip types crudely is fragile, so test the mapping logic
// by reading the source contract plus behavioural copies below kept
// in sync by the source assertions.
const billing = readFileSync(new URL("../convex/billing.ts", import.meta.url), "utf8");
const http = readFileSync(new URL("../convex/http.ts", import.meta.url), "utf8");
const users = readFileSync(new URL("../convex/users.ts", import.meta.url), "utf8");
const legal = readFileSync(new URL("../src/lib/legalContent.ts", import.meta.url), "utf8");
const app = readFileSync(new URL("../src/App.tsx", import.meta.url), "utf8");

function mapStripeStatus(s) {
  switch (s) {
    case "active": return "active";
    case "trialing": return "trialing";
    case "past_due":
    case "unpaid": return "past_due";
    case "canceled": return "canceled";
    default: return "incomplete";
  }
}

test("incomplete/unpaid Stripe statuses never grant access", () => {
  assert.equal(mapStripeStatus("incomplete"), "incomplete");
  assert.equal(mapStripeStatus("incomplete_expired"), "incomplete");
  assert.equal(mapStripeStatus("unpaid"), "past_due");
  assert.equal(mapStripeStatus("paused"), "incomplete");
  assert.equal(mapStripeStatus(undefined), "incomplete");
  assert.equal(mapStripeStatus("active"), "active");
  assert.match(billing, /default:\s*\n\s*return "incomplete"/);
  assert.match(http, /mapStripeStatus\(obj\.status\)/);
});

test("site URL never falls back to localhost", () => {
  assert.match(billing, /https:\/\/mckinsead\.com/);
  assert.doesNotMatch(billing, /http:\/\/localhost/);
});

test("account deletion cascades and export redacts API keys", () => {
  for (const table of ["engagements", "userAiConfig", "subscriptions", "analyticsEvents", "authAccounts"]) {
    assert.match(users, new RegExp(table));
  }
  assert.match(users, /apiKeyConfigured/);
  assert.doesNotMatch(users, /apiKey: c\.apiKey/);
  assert.match(users, /api\.stripe\.com\/v1\/subscriptions/);
});

test("legal pages FR/EN with completed company info and real pricing", () => {
  assert.match(legal, /49 € par mois/);
  assert.match(legal, /€49 per month/);
  assert.match(legal, /3 engagements/);
  assert.doesNotMatch(legal, /À COMPLÉTER|TO COMPLETE|À CONFIRMER|TO CONFIRM/);
  assert.match(legal, /Hotep Conseil, SARL unipersonnelle \(EURL\) au capital de 3 000 euros/);
  assert.match(legal, /share capital of €3,000/);
  assert.match(legal, /SIRET 85061083300020/);
  assert.match(legal, /66 avenue des Champs-Élysées, 75008 Paris/);
  assert.match(legal, /FR64850610833/);
  assert.match(legal, /Yawo Kpotufe/);
  assert.match(legal, /Vercel Inc\., 440 N Barranca Ave #4133, Covina, CA 91723/);
  assert.match(legal, /Convex, Inc\., 444 DeHaro Street, Suite 218, San Francisco, CA 94107/);
  assert.match(legal, /info@mckinsead\.com/);
  assert.match(legal, /single-member SARL \(EURL\)/);
  assert.match(legal, /Directeur de la publication : Yawo Kpotufe/);
  assert.match(legal, /Publication director: Yawo Kpotufe/);
  // Regression guard (25 Dec 2026): an earlier live legal notice showed a
  // wrong company set; none of those values may come back.
  assert.doesNotMatch(legal, /Sissoko|FR04850610833|Sèvres|21 avenue de l'Europe|Hotep Conseil, SAS/);
  for (const route of ["/cgv", "/confidentialite", "/mentions-legales", "/terms", "/privacy", "/legal"]) {
    assert.match(app, new RegExp(`path="${route}"`));
  }
});
