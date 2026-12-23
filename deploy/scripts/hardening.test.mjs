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
    decryptSecret,
    encryptSecret,
    isEncryptedSecret,
  } = await vite.ssrLoadModule("/convex/secretCrypto.ts");
  const { joinPdfPages } = await vite.ssrLoadModule("/src/lib/pdfText.ts");
  const { DEFAULT_MODELS } = await vite.ssrLoadModule("/convex/llm.ts").catch(
    () => ({ DEFAULT_MODELS: null }),
  );

  // 32-byte test key (not a real secret).
  const key = Buffer.alloc(32, 7).toString("base64");
  const otherKey = Buffer.alloc(32, 9).toString("base64");

  // Round-trip, ciphertext hides plaintext, IV randomises output.
  const stored = await encryptSecret("sk-test-123", key);
  assert.ok(isEncryptedSecret(stored));
  assert.ok(!stored.includes("sk-test-123"));
  assert.equal(await decryptSecret(stored, key), "sk-test-123");
  assert.notEqual(await encryptSecret("sk-test-123", key), stored);

  // Legacy plaintext passes through unchanged (backward compatible).
  assert.equal(await decryptSecret("sk-legacy", key), "sk-legacy");
  assert.equal(await decryptSecret("sk-legacy", undefined), "sk-legacy");
  assert.ok(!isEncryptedSecret("sk-legacy"));

  // Fail closed: no env key => cannot encrypt; encrypted value without
  // key or with wrong key => clear error, never silent plaintext.
  await assert.rejects(() => encryptSecret("sk-x", undefined), /BYOK_ENCRYPTION_KEY/);
  await assert.rejects(() => decryptSecret(stored, undefined), /BYOK_ENCRYPTION_KEY/);
  await assert.rejects(() => decryptSecret(stored, otherKey), /decrypt/);
  await assert.rejects(() => encryptSecret("sk-x", "aGVsbG8="), /32 bytes/);

  // PDF page joining: page markers, whitespace normalised, empties dropped.
  const text = joinPdfPages([
    ["Revenue  grew", "12% ", ""],
    [],
    ["Churn fell to 3.1%"],
  ]);
  assert.equal(
    text,
    "[Page 1]\nRevenue grew 12%\n\n[Page 3]\nChurn fell to 3.1%",
  );
  assert.equal(joinPdfPages([[], ["  "]]), "");

  // Default models refreshed (llm.ts may fail to load without
  // convex/_generated in a clean checkout; then this is skipped).
  if (DEFAULT_MODELS) {
    assert.equal(DEFAULT_MODELS.anthropic, "claude-sonnet-5-6");
    assert.equal(DEFAULT_MODELS.openai, "gpt-6.2-sol");
  }

  console.log("hardening tests passed");
} finally {
  await vite.close();
}
