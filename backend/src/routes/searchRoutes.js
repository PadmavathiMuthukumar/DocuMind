// backend/src/routes/searchRoutes.js

import { Router } from "express";

export function createSearchRoutes({ searchController }) {
  const router = Router();

  router.post("/", searchController.search);

  return router;
}