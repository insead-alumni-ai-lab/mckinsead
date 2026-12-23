import assert from "node:assert/strict";
import { createServer } from "vite";

const vite = await createServer({
  configFile: new URL("../vite.config.ts", import.meta.url).pathname,
  server: { middlewareMode: true },
  appType: "custom",
  logLevel: "silent",
  optimizeDeps: { noDiscovery: true, include: [] },
});

try {
  const {
    canComment,
    canEdit,
    canManageShares,
    canView,
    highestRole,
    isValidEmail,
    normalizeEmail,
  } = await vite.ssrLoadModule("/convex/roles.ts");

  // Email matching is case/whitespace-insensitive.
  assert.equal(normalizeEmail("  Alice@Example.COM "), "alice@example.com");
  assert.equal(normalizeEmail(undefined), "");
  assert.ok(isValidEmail("alice@example.com"));
  assert.ok(!isValidEmail("not-an-email"));
  assert.ok(!isValidEmail("alice@example"));

  // Duplicate/legacy shares: highest privilege wins.
  assert.equal(highestRole(["viewer", "editor"]), "editor");
  assert.equal(highestRole(["commenter", "viewer"]), "commenter");
  assert.equal(highestRole([null, undefined]), null);
  assert.equal(highestRole([]), null);

  // Role capabilities: viewer read-only, commenter chats, editor
  // edits/generates, only owner manages shares.
  for (const role of ["owner", "editor", "commenter", "viewer"]) {
    assert.ok(canView(role), role);
  }
  assert.ok(!canView(null));
  assert.ok(canComment("commenter"));
  assert.ok(canComment("editor"));
  assert.ok(!canComment("viewer"));
  assert.ok(canEdit("owner"));
  assert.ok(canEdit("editor"));
  assert.ok(!canEdit("commenter"));
  assert.ok(!canEdit("viewer"));
  assert.ok(canManageShares("owner"));
  assert.ok(!canManageShares("editor"));

  console.log("collaboration access rules: ok");
} finally {
  await vite.close();
}
