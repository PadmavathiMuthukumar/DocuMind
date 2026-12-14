// backend/src/controllers/searchController.js

import { AppError } from "../middleware/errorHandler.js";

const DOCUMENT_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;
const MAX_QUERY_LENGTH = 2000;
const MAX_TOP_K = 20; // the same limit as the Python service

function invalid(message) {
  return new AppError(400, "INVALID_REQUEST", message);
}

/**
 * Checks the JSON body of POST /api/search and returns clean values.
 * Throws a 400 error with a clear message if anything is wrong.
 */
export function parseSearchRequest(body) {
  if (body === null || typeof body !== "object" || Array.isArray(body)) {
    throw invalid('Send a JSON body like {"query": "your question"}.');
  }

  const { query, document_id: documentId, top_k: topK } = body;

  if (typeof query !== "string" || query.trim() === "") {
    throw invalid("query must be a non-empty text.");
  }

  const cleanQuery = query.trim();

  if (cleanQuery.length > MAX_QUERY_LENGTH) {
    throw invalid(`query must be at most ${MAX_QUERY_LENGTH} characters.`);
  }

  let cleanDocumentId = null;

  if (documentId !== undefined && documentId !== null) {
    if (typeof documentId !== "string" || !DOCUMENT_ID_PATTERN.test(documentId)) {
      throw invalid("document_id is not valid.");
    }

    cleanDocumentId = documentId;
  }

  let cleanTopK = null;

  if (topK !== undefined && topK !== null) {
    if (!Number.isInteger(topK) || topK < 1 || topK > MAX_TOP_K) {
      throw invalid(`top_k must be a whole number from 1 to ${MAX_TOP_K}.`);
    }

    cleanTopK = topK;
  }

  return { query: cleanQuery, documentId: cleanDocumentId, topK: cleanTopK };
}

export function createSearchController({ semanticClient, documentService }) {
  async function search(req, res) {
    const { query, documentId, topK } = parseSearchRequest(req.body);

    // Asking about a document that does not exist is a clear 404,
    // not a confusing empty answer.
    if (documentId) {
      await documentService.getDocument(documentId);
    }

    // Python's answer already has our agreed format
    // (query, no_match, message, results), so we pass it on.
    const answer = await semanticClient.search({ query, documentId, topK });

    res.json(answer);
  }

  return { search };
}