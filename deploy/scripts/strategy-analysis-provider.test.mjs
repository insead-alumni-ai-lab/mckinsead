import assert from "node:assert/strict";
import { createServer } from "vite";

const originalFetch = globalThis.fetch;
const originalAnthropicKey = process.env.ANTHROPIC_API_KEY;
const originalOpenAIKey = process.env.OPENAI_API_KEY;
const vite = await createServer({
  configFile: false,
  root: new URL("..", import.meta.url).pathname,
  server: { middlewareMode: true },
  appType: "custom",
  logLevel: "silent",
  optimizeDeps: { noDiscovery: true, include: [] },
});

try {
  delete process.env.ANTHROPIC_API_KEY;
  delete process.env.OPENAI_API_KEY;

  const { strategyAnalysis } = await vite.ssrLoadModule("/convex/ai.ts");
  let requestUrl = "";
  let authorization = "";
  globalThis.fetch = async (input, init) => {
    requestUrl = String(input);
    authorization = new Headers(init?.headers).get("Authorization") ?? "";
    return Response.json({
      choices: [{ message: { content: "Analysis generated" } }],
    });
  };

  const ctx = {
    auth: {
      getUserIdentity: async () => ({ subject: "test-user|test-session" }),
    },
    runQuery: async () => [
      { provider: "openai", apiKey: "user-key", model: "gpt-test" },
    ],
  };
  const result = await strategyAnalysis._handler(ctx, {
    prompt: "Test the hypothesis",
    framework: "hypothesis-driven analysis",
    context: "Test context",
  });

  assert.equal(result, "Analysis generated");
  assert.equal(requestUrl, "https://api.openai.com/v1/chat/completions");
  assert.equal(authorization, "Bearer user-key");
  console.log("strategyAnalysis uses the authenticated user's AI provider");
} finally {
  globalThis.fetch = originalFetch;
  if (originalAnthropicKey === undefined) {
    delete process.env.ANTHROPIC_API_KEY;
  } else {
    process.env.ANTHROPIC_API_KEY = originalAnthropicKey;
  }
  if (originalOpenAIKey === undefined) {
    delete process.env.OPENAI_API_KEY;
  } else {
    process.env.OPENAI_API_KEY = originalOpenAIKey;
  }
  await vite.close();
}
