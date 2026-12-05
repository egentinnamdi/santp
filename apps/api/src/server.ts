import { createApp } from "./app.js";
import { closeDatabasePool, testDatabaseConnection } from "./config/db.js";
import { env } from "./config/env.js";

async function bootstrap() {
  try {
    await testDatabaseConnection();
    console.log("[api] Connected to Neon PostgreSQL database");
  } catch (error) {
    console.error("[api] Failed to connect to Neon PostgreSQL:", error);
    process.exit(1);
  }

  const app = createApp();

  const server = app.listen(env.PORT, () => {
    console.log(
      `[api] Server listening on http://localhost:${env.PORT} (${env.NODE_ENV})`
    );
  });

  const shutdown = async (signal: string) => {
    console.log(`[api] ${signal} received, shutting down gracefully...`);
    server.close(async () => {
      await closeDatabasePool();
      process.exit(0);
    });
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}

void bootstrap();
