import { Router, Request, Response } from "express";
import { UsageEvent } from "../models/usageEvent";
import { computeCost, PRICING } from "../services/pricing";

export const usageRouter = Router();

const VALID_GROUP_BY = ["day", "model"] as const;
type GroupBy = (typeof VALID_GROUP_BY)[number];

function parseIsoDate(raw: unknown, field: string): Date | { error: string } {
  if (typeof raw !== "string") return { error: `${field} is required (ISO 8601)` };
  const d = new Date(raw);
  if (isNaN(d.getTime())) return { error: `${field} is not a valid ISO 8601 date` };
  return d;
}

usageRouter.get("/", async (req: Request, res: Response) => {
  const { api_key, from, to, group_by } = req.query;

  if (typeof api_key !== "string" || api_key.length === 0) {
    return res.status(400).json({ error: "api_key is required" });
  }

  const fromDate = parseIsoDate(from, "from");
  if ("error" in fromDate) return res.status(400).json({ error: fromDate.error });

  const toDate = parseIsoDate(to, "to");
  if ("error" in toDate) return res.status(400).json({ error: toDate.error });

  if (fromDate > toDate) {
    return res.status(400).json({ error: "from must be <= to" });
  }

  const groupBy: GroupBy = (group_by as GroupBy) || "day";
  if (!VALID_GROUP_BY.includes(groupBy)) {
    return res.status(400).json({ error: `group_by must be one of: ${VALID_GROUP_BY.join(", ")}` });
  }

  const groupKey =
    groupBy === "day"
      ? { $dateToString: { format: "%Y-%m-%d", date: "$timestamp", timezone: "UTC" } }
      : "$model";

  const aggregated = await UsageEvent.aggregate<{
    _id: string;
    input_tokens: number;
    output_tokens: number;
    requests: number;
  }>([
    {
      $match: {
        api_key,
        timestamp: { $gte: fromDate, $lte: toDate },
      },
    },
    {
      $group: {
        _id: groupKey,
        input_tokens: { $sum: "$input_tokens" },
        output_tokens: { $sum: "$output_tokens" },
        requests: { $sum: 1 },
      },
    },
    { $sort: { _id: 1 } },
  ]);

  const groups = aggregated.map((row) => ({
    [groupBy]: row._id,
    input_tokens: row.input_tokens,
    output_tokens: row.output_tokens,
    requests: row.requests,
    cost: computeCost(row.input_tokens, row.output_tokens),
  }));

  const total_input_tokens = groups.reduce((s, g) => s + g.input_tokens, 0);
  const total_output_tokens = groups.reduce((s, g) => s + g.output_tokens, 0);
  const total_requests = groups.reduce((s, g) => s + g.requests, 0);
  const total_cost = computeCost(total_input_tokens, total_output_tokens);

  res.json({
    api_key,
    from: fromDate.toISOString(),
    to: toDate.toISOString(),
    group_by: groupBy,
    pricing: PRICING,
    total_requests,
    total_input_tokens,
    total_output_tokens,
    total_cost,
    groups,
  });
});
