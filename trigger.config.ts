import { defineConfig } from "@trigger.dev/sdk";

export default defineConfig({
  project: process.env.TRIGGER_PROJECT_REF ?? "proj_shopagent",
  dirs: ["./src/trigger"],
  runtime: "node",
  maxDuration: 900,
  retries: {
    enabledInDev: true,
    default: { maxAttempts: 4, factor: 2, minTimeoutInMs: 2_000, maxTimeoutInMs: 60_000, randomize: true },
  },
  build: {
    // Our server modules import "server-only"; the react-server condition resolves it to a no-op.
    conditions: ["react-server"],
  },
});
