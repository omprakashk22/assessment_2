import { Router, Request, Response } from "express";
import { authenticate } from "../middleware/auth";
import { rateLimit } from "../middleware/rateLimit";
import { UsageEvent } from "../models/usageEvent";

export const completionsRouter = Router();

function tokenizePrompt(prompt: string): number {
  return Math.round(prompt.length / 4);
}

function randomOutputTokens(): number {
  return Math.floor(Math.random() * (200 - 50 + 1)) + 50;
}

completionsRouter.post(
  "/v1/:deployment_id/completions",
  authenticate,
  rateLimit,
  async (req: Request, res: Response) => {
    const { prompt } = req.body ?? {};
    if (typeof prompt !== "string") {
      return res.status(400).json({ error: "prompt must be a string" });
    }

    const deployment = req.deployment!;
    const apiKey = req.apiKey!;

    const input_tokens = tokenizePrompt(prompt);
    const output_tokens = randomOutputTokens();

    await UsageEvent.create({
      api_key: apiKey,
      deployment_id: deployment.id,
      model: deployment.model,
      input_tokens,
      output_tokens,
      timestamp: new Date(),
    });

    res.json({
      output: "mocked response",
      input_tokens,
      output_tokens,
    });
  }
);
