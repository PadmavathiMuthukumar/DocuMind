// backend/src/routes/documentRoutes.js

import { Router } from "express";

import { uploadPdfs } from "../middleware/uploadMiddleware.js";

export function createDocumentRoutes({ documentController }) {
  const router = Router();

  router.get("/", documentController.list);

  // First uploadPdfs saves the files, then the controller handles them.
  router.post("/upload", uploadPdfs, documentController.upload);

  router.get("/:id", documentController.get);
  router.delete("/:id", documentController.remove);

  return router;
}