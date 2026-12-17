import "dotenv/config";
import express from "express";
import fs from "node:fs";
import { createServer } from "http";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "./oauth";
import { appRouter } from "../routers";
import { createContext } from "./context";
import { serveStatic, setupVite } from "./vite";
import { getDailyCollectionSources, receiveDailyCollection } from "../dailyCollection";
import { runAiMetadataCompletion, startPersistentAiMetadataWorker } from "../aiMetadataCompletion";

async function startServer() {
  const app = express();
  const server = createServer(app);
  // Configure body parser with larger size limit for file uploads
  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));
  // OAuth callback under /api/oauth/callback
  registerOAuthRoutes(app);
  app.get("/api/scheduled/daily-video-collection/sources", getDailyCollectionSources);
  app.post("/api/scheduled/daily-video-collection", receiveDailyCollection);
  app.post("/api/scheduled/ai-metadata-completion", runAiMetadataCompletion);
  // tRPC API
  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
    })
  );
  // development mode uses Vite, production mode uses static files
  if (process.env.NODE_ENV === "development") {
    const localPilotCache = process.env.MOTION_PILOT_CACHE_DIR || "C:\\iketeru_local_cache\\motion_pilot_15";
    if (fs.existsSync(localPilotCache)) {
      app.use("/api/local-motion-pilot", express.static(localPilotCache));
    }
    const localBatchV2Cache = process.env.MOTION_BATCH_V2_CACHE_DIR || "C:\\iketeru_local_cache\\motion_batch_v2";
    if (fs.existsSync(localBatchV2Cache)) {
      app.use("/api/local-motion-batch-v2", express.static(localBatchV2Cache));
    }
    const localPresetsV2 = "C:\\iketeru_local_cache\\motion_presets_verify_v2";
    if (fs.existsSync(localPresetsV2)) {
      app.use("/api/local-motion-presets-v2", express.static(localPresetsV2));
    }
    const localPresetsV3 = "C:\\iketeru_local_cache\\motion_presets_verify_v3";
    if (fs.existsSync(localPresetsV3)) {
      app.use("/api/local-motion-presets-v3", express.static(localPresetsV3));
    }
    const localPresetsV4 = "C:\\iketeru_local_cache\\motion_presets_verify_v4";
    if (fs.existsSync(localPresetsV4)) {
      app.use("/api/local-motion-presets-v4", express.static(localPresetsV4));
    }
    await setupVite(app, server);
  } else {
    serveStatic(app);
  }

  const port = Number(process.env.PORT ?? 3000);

  server.listen(port, () => {
    console.log(`Server running on http://localhost:${port}/`);
    startPersistentAiMetadataWorker(port);
  });
}

startServer().catch(console.error);
