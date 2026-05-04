import crypto from "crypto";
import { config } from "../config";
import { Deployment } from "../models/deployment";
import { getRedis } from "../db/redis";

export function scheduleProvisioning(deploymentId: string): void {
  setTimeout(() => {
    void completeProvisioning(deploymentId);
  }, config.provisioningDelayMs).unref?.();
}

async function completeProvisioning(deploymentId: string): Promise<void> {
  const apiKey = `sk_${crypto.randomBytes(24).toString("hex")}`;
  const endpointUrl = `${config.publicBaseUrl}/v1/${deploymentId}/completions`;

  // Only flip provisioning -> ready. If it was terminated mid-flight, leave it alone.
  await Deployment.updateOne(
    { _id: deploymentId, status: "provisioning" },
    {
      $set: {
        status: "ready",
        api_key: apiKey,
        endpoint_url: endpointUrl,
        ready_at: new Date(),
      },
    }
  );
}

export async function invalidateAuthCache(apiKey: string | null | undefined): Promise<void> {
  if (!apiKey) return;
  await getRedis().del(`dep:${apiKey}`);
}
