import { createApp } from "./app";
import { config } from "./config";
import { connectMongo } from "./db/mongo";
import { getRedis } from "./db/redis";

async function main(): Promise<void> {
  await connectMongo();
  // Initialize redis eagerly so connection errors surface at boot.
  getRedis();

  const app = createApp();
  app.listen(config.port, () => {
    // eslint-disable-next-line no-console
    console.log(`screener api listening on :${config.port}`);
  });
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error("fatal startup error:", err);
  process.exit(1);
});
