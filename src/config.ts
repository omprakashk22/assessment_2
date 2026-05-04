export const config = {
  port: parseInt(process.env.PORT || "3000", 10),
  mongoUri: process.env.MONGO_URI || "mongodb://localhost:27017/api_key_management",
  redisUrl: process.env.REDIS_URL || "redis://localhost:6379",
  provisioningDelayMs: parseInt(process.env.PROVISIONING_DELAY_MS || "10000", 10),
  rateLimitPerMin: parseInt(process.env.RATE_LIMIT_PER_MIN || "100", 10),
  publicBaseUrl: process.env.PUBLIC_BASE_URL || "http://localhost:3000",
  isTest: process.env.NODE_ENV === "test",
};
