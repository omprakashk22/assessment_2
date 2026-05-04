import { afterAll, afterEach, beforeAll } from "vitest";
import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { disconnectRedis, getRedis } from "../src/db/redis";

let mongo: MongoMemoryServer;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
});

afterEach(async () => {
  const collections = mongoose.connection.collections;
  for (const c of Object.values(collections)) {
    await c.deleteMany({});
  }
  await getRedis().flushall();
});

afterAll(async () => {
  await mongoose.disconnect();
  await disconnectRedis();
  if (mongo) await mongo.stop();
});
