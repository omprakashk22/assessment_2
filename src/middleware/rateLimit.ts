import { Request, Response, NextFunction } from "express";
import { getRedis } from "../db/redis";
import { config } from "../config";

const WINDOW_SECONDS = 60;

export async function rateLimit(req: Request, res: Response, next: NextFunction): Promise<void> {
  const apiKey = req.apiKey;
  if (!apiKey) {
    // Should not happen — authenticate runs first. Defensive fail-closed.
    res.status(401).json({ error: "unauthenticated" });
    return;
  }

  const redis = getRedis();
  const key = `rl:${apiKey}`;
  const count = await redis.incr(key);
  if (count === 1) {
    await redis.expire(key, WINDOW_SECONDS);
  }

  if (count > config.rateLimitPerMin) {
    res.status(429).json({ error: "rate limit exceeded", limit: config.rateLimitPerMin });
    return;
  }

  next();
}
