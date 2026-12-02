import { createHash, randomUUID } from "node:crypto";
import { buildAuthApp } from "../../src/auth/routes.js";
import { registerSocialRoutes } from "../../src/social/routes.js";
import { registerStoryRoutes } from "../../src/stories/routes.js";
import { MemorySocialStore } from "./memory-social-store.js";
import { MemoryStoryStore } from "./memory-story-store.js";

export async function makeSocialApp(usernames = ["riley", "jules", "morgan"]) {
  const store = new MemorySocialStore();
  const accounts = new Map(usernames.map((username) => [username, store.addUser(username)]));
  const cookies = new Map<string, string>();
  for (const [username, account] of accounts) {
    const token = `session-${username}-${randomUUID()}`;
    const tokenHash = createHash("sha256").update(token).digest("hex");
    await store.createSession({ userId: account.id, tokenHash, expiresAt: new Date(Date.now() + 60_000) });
    cookies.set(username, `gengram_session=${token}`);
  }
  const app = await buildAuthApp({ store, rateLimitMax: 1000 });
  registerSocialRoutes(app, store, store);
  const storyStore = new MemoryStoryStore(store);
  registerStoryRoutes(app, store, storyStore);
  return { app, store, storyStore, accounts, cookies, close: () => app.close() };
}
