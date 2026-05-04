import { Request, Response, NextFunction } from "express";
import { Deployment, DeploymentStatus, SupportedModel } from "../models/deployment";
import { getRedis } from "../db/redis";

export interface AuthedDeployment {
  id: string;
  model: SupportedModel;
  status: DeploymentStatus;
  api_key: string;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      deployment?: AuthedDeployment;
      apiKey?: string;
    }
  }
}

const CACHE_TTL_SECONDS = 60;

function cacheKey(apiKey: string): string {
  return `dep:${apiKey}`;
}

async function lookupByApiKey(apiKey: string): Promise<AuthedDeployment | null> {
  const redis = getRedis();
  const cached = await redis.get(cacheKey(apiKey));
  if (cached) {
    try {
      return JSON.parse(cached) as AuthedDeployment;
    } catch {
      // fall through to DB
    }
  }

  const doc = await Deployment.findOne({ api_key: apiKey }).lean();
  if (!doc) return null;

  const result: AuthedDeployment = {
    id: String(doc._id),
    model: doc.model as SupportedModel,
    status: doc.status as DeploymentStatus,
    api_key: doc.api_key as string,
  };
  await redis.set(cacheKey(apiKey), JSON.stringify(result), "EX", CACHE_TTL_SECONDS);
  return result;
}

export async function authenticate(req: Request, res: Response, next: NextFunction): Promise<void> {
  const header = req.header("authorization") || "";
  const match = /^Bearer\s+(.+)$/i.exec(header.trim());
  if (!match) {
    res.status(401).json({ error: "missing or malformed Authorization header" });
    return;
  }
  const apiKey = match[1].trim();

  const deployment = await lookupByApiKey(apiKey);
  if (!deployment) {
    res.status(401).json({ error: "invalid api key" });
    return;
  }

  const requestedId = req.params.deployment_id;
  if (requestedId && requestedId !== deployment.id) {
    res.status(403).json({ error: "api key does not match this deployment" });
    return;
  }

  if (deployment.status !== "ready") {
    res.status(409).json({ error: `deployment is ${deployment.status}` });
    return;
  }

  req.deployment = deployment;
  req.apiKey = apiKey;
  next();
}
