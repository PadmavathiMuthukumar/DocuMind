// backend/src/app.js

import cors from "cors";
import express from "express";

import { getDatabaseState } from "./config/database.js";
import { config } from "./config/env.js";
import { createDocumentController } from "./controllers/documentController.js";
import { createSearchController } from "./controllers/searchController.js";
import { errorHandler, notFoundHandler } from "./middleware/errorHandler.js";
import { createDocumentRoutes } from "./routes/documentRoutes.js";
import { createSearchRoutes } from "./routes/searchRoutes.js";
import { createDocumentService } from "./services/documentService.js";
import { semanticService } from "./services/semanticService.js";

/**
 * Builds the Express app but does NOT start listening.
 * The Python client can be replaced (tests use a pretend one).
 */
export function createApp({ semanticClient = semanticService } = {}) {
  const app = express();

  app.disable("x-powered-by");

  app.use(cors({ origin: config.corsOrigins }));
  app.use(express.json({ limit: "100kb" }));

  // "Is the backend process alive?" Always works.
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", service: "documind-backend" });
  });

  // "Are the things the backend depends on alive?"
  app.get("/api/status", async (req, res) => {
    let semantic;

    try {
      const health = await semanticClient.health();

      semantic = {
        status: "ok",
        model: health.model,
        chunk_count: health.chunk_count,
      };
    } catch {
      semantic = { status: "unreachable" };
    }

    res.json({ backend: "ok", database: getDatabaseState(), semantic });
  });

  const documentService = createDocumentService({
    semanticClient,
    uploadDir: config.uploadDir,
  });
  const documentController = createDocumentController({ documentService });
  const searchController = createSearchController({ semanticClient, documentService });

  app.use("/api/documents", createDocumentRoutes({ documentController }));
  app.use("/api/search", createSearchRoutes({ searchController }));

  // Order matters: these two must come last.
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}