import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createServer } from "vite";

const vite = await createServer({
  configFile: new URL("../vite.config.ts", import.meta.url).pathname,
  server: { middlewareMode: true },
  appType: "custom",
  logLevel: "silent",
  optimizeDeps: { noDiscovery: true, include: [] },
});

try {
  const { candidateEmails, roleForEmails } =
    await vite.ssrLoadModule("/convex/roles.ts");
  const { safeNextPath, withNext } =
    await vite.ssrLoadModule("/src/lib/returnPath.ts");

  // Legacy account: no email on users row, password account id is email
  assert.deepEqual(candidateEmails(undefined, ["Guest@Example.com"]), [
    "guest@example.com",
  ]);
  // OAuth opaque ids are not emails
  assert.deepEqual(candidateEmails("a@b.com", ["10987654321"]), ["a@b.com"]);
  assert.deepEqual(candidateEmails(null, [null, undefined, ""]), []);

  const shares = [
    { active: true, sharedWithEmail: "guest@example.com", role: "viewer" },
    { active: true, sharedWithEmail: "guest@example.com", role: "editor" },
    { active: false, sharedWithEmail: "guest@example.com", role: "owner" },
  ];
  assert.equal(roleForEmails(shares, ["guest@example.com"]), "editor");
  assert.equal(roleForEmails(shares, ["other@example.com"]), null);

  // Invite return path survives auth, open redirects do not
  assert.equal(safeNextPath("/engagement/abc123"), "/engagement/abc123");
  assert.equal(safeNextPath("//evil.example"), null);
  assert.equal(safeNextPath("https://evil.example"), null);
  assert.equal(safeNextPath("/login"), null);
  assert.equal(safeNextPath(null), null);
  assert.equal(
    withNext("/login", "/engagement/abc"),
    "/login?next=%2Fengagement%2Fabc",
  );

  // Regression: null engagement must not render the spinner
  const page = readFileSync(
    new URL("../src/pages/EngagementPage.tsx", import.meta.url),
    "utf8",
  );
  assert.match(page, /engagement === undefined/);
  assert.match(page, /engagement === null/);
  assert.doesNotMatch(page, /if \(!engagement\) \{/);

  const guard = readFileSync(
    new URL("../src/components/ProtectedRoute.tsx", import.meta.url),
    "utf8",
  );
  assert.match(guard, /withNext\("\/login", next\)/);
  assert.match(guard, /loadingTimeout/);

  console.log("invite-loading tests passed");
} finally {
  await vite.close();
}
