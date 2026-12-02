import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv } from "vite";

const appDirectory = dirname(fileURLToPath(import.meta.url));
const workspaceDirectory = resolve(appDirectory, "../..");

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, workspaceDirectory, "");

  return {
    envDir: workspaceDirectory,
    plugins: [react()],
    server: {
      host: "127.0.0.1",
      port: Number(env.WEB_PORT ?? 5173),
      strictPort: true,
      proxy: {
        "/api": {
          target: env.VITE_API_PROXY_TARGET ?? "http://127.0.0.1:3001",
          changeOrigin: true,
        },
      },
    },
  };
});
