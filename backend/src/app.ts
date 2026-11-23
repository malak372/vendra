import cors from "cors";
import express from "express";
import { healthRouter } from "./routes/health.routes";
import { storesRouter } from "./routes/stores.routes";
import { productsRouter } from "./routes/products.routes";

export const app = express();
const frontendOrigin = process.env.FRONTEND_ORIGIN;
app.use(cors(frontendOrigin ? { origin: frontendOrigin } : {}));
app.use(express.json({ limit: "1mb" }));

app.use("/api", healthRouter);
app.use("/api", storesRouter);
app.use("/api", productsRouter);

app.use((_req, res) => { res.status(404).json({ error: "Route not found" }); });
app.use((err: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error("API error", err);
  res.status(500).json({ error: "Internal server error" });
});
