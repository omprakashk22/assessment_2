import mongoose, { Schema, InferSchemaType, Types } from "mongoose";
import { SUPPORTED_MODELS } from "./deployment";

const usageEventSchema = new Schema(
  {
    api_key: { type: String, required: true },
    deployment_id: { type: Schema.Types.ObjectId, ref: "Deployment", required: true },
    model: { type: String, enum: SUPPORTED_MODELS, required: true },
    input_tokens: { type: Number, required: true, min: 0 },
    output_tokens: { type: Number, required: true, min: 0 },
    timestamp: { type: Date, default: () => new Date(), required: true },
  },
  { versionKey: false }
);

// Covers /usage range scans grouped by api_key.
usageEventSchema.index({ api_key: 1, timestamp: 1 });

export type UsageEventDoc = InferSchemaType<typeof usageEventSchema> & { _id: Types.ObjectId };

export const UsageEvent =
  (mongoose.models.UsageEvent as mongoose.Model<UsageEventDoc>) ||
  mongoose.model("UsageEvent", usageEventSchema);
