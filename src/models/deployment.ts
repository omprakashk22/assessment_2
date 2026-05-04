import mongoose, { Schema, InferSchemaType, Types } from "mongoose";

export const DEPLOYMENT_STATUSES = ["provisioning", "ready", "terminated"] as const;
export type DeploymentStatus = (typeof DEPLOYMENT_STATUSES)[number];

export const SUPPORTED_MODELS = ["model-a", "model-b"] as const;
export type SupportedModel = (typeof SUPPORTED_MODELS)[number];

const deploymentSchema = new Schema(
  {
    model: { type: String, enum: SUPPORTED_MODELS, required: true },
    status: { type: String, enum: DEPLOYMENT_STATUSES, required: true, default: "provisioning" },
    endpoint_url: { type: String, default: null },
    api_key: { type: String, default: null },
    created_at: { type: Date, default: () => new Date() },
    ready_at: { type: Date, default: null },
    terminated_at: { type: Date, default: null },
  },
  { versionKey: false }
);

// Sparse + unique: api_key is null until ready, then unique across deployments.
deploymentSchema.index({ api_key: 1 }, { unique: true, sparse: true });

export type DeploymentDoc = InferSchemaType<typeof deploymentSchema> & { _id: Types.ObjectId };

export const Deployment =
  (mongoose.models.Deployment as mongoose.Model<DeploymentDoc>) ||
  mongoose.model("Deployment", deploymentSchema);
