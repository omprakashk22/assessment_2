import { describe, it, expect } from "vitest";
import request from "supertest";
import { makeApp } from "./helpers";

describe("deployment lifecycle", () => {
  it("transitions provisioning -> ready -> terminated and rejects bad models", async () => {
    const app = makeApp();

    // Bad model -> 400
    await request(app).post("/deployments").send({ model: "model-x" }).expect(400);

    // Create
    const created = await request(app)
      .post("/deployments")
      .send({ model: "model-a" })
      .expect(202);
    expect(created.body.status).toBe("provisioning");
    expect(created.body.deployment_id).toBeTruthy();
    const id = created.body.deployment_id;

    // Immediately fetched: still provisioning, no creds yet
    const provisioning = await request(app).get(`/deployments/${id}`).expect(200);
    expect(provisioning.body.status).toBe("provisioning");
    expect(provisioning.body.api_key).toBeUndefined();
    expect(provisioning.body.endpoint_url).toBeUndefined();

    // Wait for the timer (50ms in tests)
    await new Promise((r) => setTimeout(r, 150));

    const ready = await request(app).get(`/deployments/${id}`).expect(200);
    expect(ready.body.status).toBe("ready");
    expect(ready.body.api_key).toMatch(/^sk_/);
    expect(ready.body.endpoint_url).toContain(`/v1/${id}/completions`);

    // Terminate
    const deleted = await request(app).delete(`/deployments/${id}`).expect(200);
    expect(deleted.body.status).toBe("terminated");

    // GET after delete shows terminated
    const afterDelete = await request(app).get(`/deployments/${id}`).expect(200);
    expect(afterDelete.body.status).toBe("terminated");
    expect(afterDelete.body.api_key).toBeUndefined();
  });
});
