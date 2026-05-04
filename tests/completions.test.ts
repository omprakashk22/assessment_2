import { describe, it, expect } from "vitest";
import request from "supertest";
import { createReadyDeployment, makeApp } from "./helpers";
import { UsageEvent } from "../src/models/usageEvent";

describe("POST /v1/:deployment_id/completions", () => {
  it("rejects unauthorized + cross-deployment + not-ready, succeeds on happy path, and rate-limits", async () => {
    const app = makeApp();

    const a = await createReadyDeployment(app, "model-a");
    const b = await createReadyDeployment(app, "model-b");

    // 401: missing auth
    await request(app)
      .post(`/v1/${a.deployment_id}/completions`)
      .send({ prompt: "hi" })
      .expect(401);

    // 401: bogus key
    await request(app)
      .post(`/v1/${a.deployment_id}/completions`)
      .set("Authorization", "Bearer not-a-real-key")
      .send({ prompt: "hi" })
      .expect(401);

    // 403: valid key but wrong deployment
    await request(app)
      .post(`/v1/${b.deployment_id}/completions`)
      .set("Authorization", `Bearer ${a.api_key}`)
      .send({ prompt: "hi" })
      .expect(403);

    // Happy path
    const prompt = "0123456789ABCDEF"; // length 16 -> 4 input tokens
    const ok = await request(app)
      .post(`/v1/${a.deployment_id}/completions`)
      .set("Authorization", `Bearer ${a.api_key}`)
      .send({ prompt })
      .expect(200);
    expect(ok.body.output).toBe("mocked response");
    expect(ok.body.input_tokens).toBe(4);
    expect(ok.body.output_tokens).toBeGreaterThanOrEqual(50);
    expect(ok.body.output_tokens).toBeLessThanOrEqual(200);

    // Usage event was recorded
    const events = await UsageEvent.find({ api_key: a.api_key }).lean();
    expect(events).toHaveLength(1);
    expect(events[0].input_tokens).toBe(4);
    expect(events[0].model).toBe("model-a");

    // 409: terminated deployment
    await request(app).delete(`/deployments/${a.deployment_id}`).expect(200);
    await request(app)
      .post(`/v1/${a.deployment_id}/completions`)
      .set("Authorization", `Bearer ${a.api_key}`)
      .send({ prompt: "hi" })
      .expect(409);

    // 429: exceed rate limit on b (RATE_LIMIT_PER_MIN=5 in tests)
    for (let i = 0; i < 5; i++) {
      await request(app)
        .post(`/v1/${b.deployment_id}/completions`)
        .set("Authorization", `Bearer ${b.api_key}`)
        .send({ prompt: "x" })
        .expect(200);
    }
    await request(app)
      .post(`/v1/${b.deployment_id}/completions`)
      .set("Authorization", `Bearer ${b.api_key}`)
      .send({ prompt: "x" })
      .expect(429);
  });
});
