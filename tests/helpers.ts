import request from "supertest";
import { Express } from "express";
import { createApp } from "../src/app";

export function makeApp(): Express {
  return createApp();
}

export async function createReadyDeployment(
  app: Express,
  model: "model-a" | "model-b" = "model-a"
): Promise<{ deployment_id: string; api_key: string; endpoint_url: string }> {
  const created = await request(app).post("/deployments").send({ model }).expect(202);

  // Wait slightly more than PROVISIONING_DELAY_MS (50ms in tests).
  await new Promise((r) => setTimeout(r, 150));

  const fetched = await request(app)
    .get(`/deployments/${created.body.deployment_id}`)
    .expect(200);

  if (fetched.body.status !== "ready") {
    throw new Error(`expected ready, got ${fetched.body.status}`);
  }
  return {
    deployment_id: fetched.body.deployment_id,
    api_key: fetched.body.api_key,
    endpoint_url: fetched.body.endpoint_url,
  };
}
