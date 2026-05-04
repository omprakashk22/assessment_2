import { describe, it, expect } from "vitest";
import request from "supertest";
import { Types } from "mongoose";
import { makeApp } from "./helpers";
import { UsageEvent } from "../src/models/usageEvent";
import { computeCost } from "../src/services/pricing";

describe("GET /usage", () => {
  it("aggregates by day and by model with correct totals + cost", async () => {
    const app = makeApp();
    const apiKey = "sk_test_usage_key";
    const depA = new Types.ObjectId();
    const depB = new Types.ObjectId();

    const day1 = new Date("2026-04-01T10:00:00Z");
    const day2 = new Date("2026-04-02T10:00:00Z");

    await UsageEvent.insertMany([
      { api_key: apiKey, deployment_id: depA, model: "model-a", input_tokens: 1000, output_tokens: 500, timestamp: day1 },
      { api_key: apiKey, deployment_id: depA, model: "model-a", input_tokens: 2000, output_tokens: 1000, timestamp: day1 },
      { api_key: apiKey, deployment_id: depB, model: "model-b", input_tokens: 4000, output_tokens: 2000, timestamp: day2 },
      // Out-of-range event — must NOT be counted
      { api_key: apiKey, deployment_id: depA, model: "model-a", input_tokens: 9999, output_tokens: 9999, timestamp: new Date("2026-05-01T00:00:00Z") },
      // Different api_key — must NOT be counted
      { api_key: "sk_other", deployment_id: depA, model: "model-a", input_tokens: 8888, output_tokens: 8888, timestamp: day1 },
    ]);

    // group_by=day
    const byDay = await request(app)
      .get("/usage")
      .query({
        api_key: apiKey,
        from: "2026-04-01T00:00:00Z",
        to: "2026-04-03T00:00:00Z",
        group_by: "day",
      })
      .expect(200);

    expect(byDay.body.total_input_tokens).toBe(7000);
    expect(byDay.body.total_output_tokens).toBe(3500);
    expect(byDay.body.total_requests).toBe(3);
    expect(byDay.body.total_cost).toBe(computeCost(7000, 3500));
    expect(byDay.body.groups).toHaveLength(2);

    const apr1 = byDay.body.groups.find((g: any) => g.day === "2026-04-01");
    expect(apr1).toBeDefined();
    expect(apr1.input_tokens).toBe(3000);
    expect(apr1.output_tokens).toBe(1500);
    expect(apr1.requests).toBe(2);
    expect(apr1.cost).toBe(computeCost(3000, 1500));

    // group_by=model
    const byModel = await request(app)
      .get("/usage")
      .query({
        api_key: apiKey,
        from: "2026-04-01T00:00:00Z",
        to: "2026-04-03T00:00:00Z",
        group_by: "model",
      })
      .expect(200);

    const modelA = byModel.body.groups.find((g: any) => g.model === "model-a");
    const modelB = byModel.body.groups.find((g: any) => g.model === "model-b");
    expect(modelA.input_tokens).toBe(3000);
    expect(modelA.output_tokens).toBe(1500);
    expect(modelB.input_tokens).toBe(4000);
    expect(modelB.output_tokens).toBe(2000);

    // Bad query: missing api_key
    await request(app).get("/usage").expect(400);
    // Bad query: invalid group_by
    await request(app)
      .get("/usage")
      .query({
        api_key: apiKey,
        from: "2026-04-01T00:00:00Z",
        to: "2026-04-03T00:00:00Z",
        group_by: "hour",
      })
      .expect(400);
  });
});
