import IORedis, { Redis } from "ioredis";
import { config } from "../config";

let client: Redis | null = null;

export function getRedis(): Redis {
  if (client) return client;
  if (config.isTest) {
    // ioredis-mock has the same interface as ioredis
    const RedisMock = require("ioredis-mock");
    client = new RedisMock();
  } else {
    client = new IORedis(config.redisUrl, { maxRetriesPerRequest: 3 });
  }
  return client!;
}

export async function disconnectRedis(): Promise<void> {
  if (client) {
    await client.quit();
    client = null;
  }
}
