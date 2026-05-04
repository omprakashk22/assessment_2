import express, { ErrorRequestHandler, Request, Response } from "express";
import { deploymentsRouter } from "./routes/deployments";
import { completionsRouter } from "./routes/completions";
import { usageRouter } from "./routes/usage";

export function createApp(): express.Express {
  const app = express();
  app.use(express.json({ limit: "1mb" }));

  app.get("/health", (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.use("/deployments", deploymentsRouter);
  app.use("/usage", usageRouter);
  app.use(completionsRouter);

  app.use((_req: Request, res: Response) => {
    res.status(404).json({ error: "not found" });
  });

  const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
    // eslint-disable-next-line no-console
    console.error("[error]", err);
    res.status(500).json({ error: "internal server error" });
  };
  app.use(errorHandler);

  return app;
}
