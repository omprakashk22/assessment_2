import { Router, Request, Response } from "express";
import { Types } from "mongoose";
import { Deployment, SUPPORTED_MODELS, SupportedModel } from "../models/deployment";
import { scheduleProvisioning, invalidateAuthCache } from "../services/provisioning";

export const deploymentsRouter = Router();

function isValidObjectId(id: string): boolean {
  return Types.ObjectId.isValid(id) && new Types.ObjectId(id).toString() === id;
}

deploymentsRouter.post("/", async (req: Request, res: Response) => {
  const { model } = req.body ?? {};
  if (!SUPPORTED_MODELS.includes(model)) {
    return res.status(400).json({
      error: `model must be one of: ${SUPPORTED_MODELS.join(", ")}`,
    });
  }

  const deployment = await Deployment.create({
    model: model as SupportedModel,
    status: "provisioning",
  });

  scheduleProvisioning(String(deployment._id));

  res.status(202).json({
    deployment_id: String(deployment._id),
    status: deployment.status,
  });
});

deploymentsRouter.get("/:id", async (req: Request, res: Response) => {
  const { id } = req.params;
  if (!isValidObjectId(id)) {
    return res.status(404).json({ error: "deployment not found" });
  }

  const deployment = await Deployment.findById(id).lean();
  if (!deployment) {
    return res.status(404).json({ error: "deployment not found" });
  }

  const body: Record<string, unknown> = {
    deployment_id: String(deployment._id),
    model: deployment.model,
    status: deployment.status,
    created_at: deployment.created_at,
  };
  if (deployment.status === "ready") {
    body.endpoint_url = deployment.endpoint_url;
    body.api_key = deployment.api_key;
    body.ready_at = deployment.ready_at;
  }
  if (deployment.status === "terminated") {
    body.terminated_at = deployment.terminated_at;
  }
  res.json(body);
});

deploymentsRouter.delete("/:id", async (req: Request, res: Response) => {
  const { id } = req.params;
  if (!isValidObjectId(id)) {
    return res.status(404).json({ error: "deployment not found" });
  }

  const before = await Deployment.findById(id);
  if (!before) {
    return res.status(404).json({ error: "deployment not found" });
  }

  if (before.status !== "terminated") {
    before.status = "terminated";
    before.terminated_at = new Date();
    await before.save();
    await invalidateAuthCache(before.api_key);
  }

  res.json({
    deployment_id: String(before._id),
    status: before.status,
    terminated_at: before.terminated_at,
  });
});
