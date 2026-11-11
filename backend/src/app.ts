import cors from "cors";
import express from "express";
import { healthRouter } from "./routes/health.routes";

export const app = express();
const frontendOrigin = process.env.FRONTEND_ORIGIN;
app.use(cors(frontendOrigin ? { origin: frontendOrigin } : {}));
app.use(express.json({ limit: "1mb" }));

app.use("/api", healthRouter);

app.use((_req, res) => {
  res.status(404).json({ error: "Route not found" });
});
