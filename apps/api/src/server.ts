import { buildAuthApp } from "./auth/routes.js";
import { prisma, prismaAuthStore, prismaGoogleAuthStore } from "./auth/prisma-store.js";
import { prismaProfileStore } from "./profile/prisma-store.js";
import { registerProfileRoutes } from "./profile/routes.js";
import { prismaSocialStore } from "./social/prisma-store.js";
import { registerSocialRoutes } from "./social/routes.js";
import { prismaStoryStore } from "./stories/prisma-store.js";
import { registerStoryRoutes } from "./stories/routes.js";

const host = process.env.API_HOST ?? "127.0.0.1";
const port = Number(process.env.API_PORT ?? 3001);

if (!Number.isInteger(port) || port < 1 || port > 65_535) {
  throw new Error("API_PORT must be an integer between 1 and 65535.");
}

const app = await buildAuthApp({ store: prismaAuthStore, googleStore: prismaGoogleAuthStore, logger: true });
registerProfileRoutes(app, prismaAuthStore, prismaProfileStore);
registerSocialRoutes(app, prismaAuthStore, prismaSocialStore);
registerStoryRoutes(app, prismaAuthStore, prismaStoryStore);

app.get("/", async () => ({ name: "GenGram API", status: "ready" }));
app.get("/api/health", async () => ({ service: "api", status: "ok" }));

try {
  await app.listen({ host, port });
} catch (error) {
  app.log.error(error);
  await prisma.$disconnect();
  process.exit(1);
}

const shutdown = async () => {
  await app.close();
  await prisma.$disconnect();
  process.exit(0);
};

process.once("SIGINT", shutdown);
process.once("SIGTERM", shutdown);
