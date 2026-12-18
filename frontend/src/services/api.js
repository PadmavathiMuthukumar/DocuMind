// frontend/src/services/api.js
//
// Every request to the backend goes through this file.
// Components never write URLs or call axios themselves.

import axios from "axios";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:5000";

const DEFAULT_TIMEOUT_MS = 30_000;
const UPLOAD_TIMEOUT_MS = 30 * 60 * 1000; // reading a big PDF can be slow

const client = axios.create({
  baseURL: `${API_BASE_URL}/api`,
  timeout: DEFAULT_TIMEOUT_MS,
});

/** An error whose message is clear and safe to show on screen. */
export class ApiError extends Error {
  constructor(message, { code = "UNKNOWN_ERROR", status = null } = {}) {
    super(message);
    this.name = "ApiError";
    this.code = code;
    this.status = status;
  }
}

// Turns any axios error into an ApiError.
function toApiError(error) {
  if (axios.isCancel(error)) {
    return new ApiError("The request was cancelled.", { code: "REQUEST_CANCELLED" });
  }

  // The backend answered with our standard { error: { code, message } }.
  const backendError = error.response?.data?.error;

  if (backendError?.message) {
    return new ApiError(backendError.message, {
      code: backendError.code,
      status: error.response.status,
    });
  }

  if (error.code === "ECONNABORTED" || error.code === "ETIMEDOUT") {
    return new ApiError("The request took too long. Please try again.", {
      code: "REQUEST_TIMEOUT",
    });
  }

  if (error.response) {
    return new ApiError(`The server sent an unexpected answer (${error.response.status}).`, {
      code: "UNEXPECTED_RESPONSE",
      status: error.response.status,
    });
  }

  // No answer at all: the backend is off or the address is wrong.
  return new ApiError("Cannot reach the server. Is the backend running?", {
    code: "NETWORK_ERROR",
  });
}

// Every failed request becomes an ApiError before it reaches our components.
client.interceptors.response.use(
  (response) => response,
  (error) => Promise.reject(toApiError(error)),
);

/** GET /api/status -> { backend, database, semantic } */
export async function getStatus() {
  const response = await client.get("/status");
  return response.data;
}

/** GET /api/documents -> { documents, count } */
export async function listDocuments() {
  const response = await client.get("/documents");
  return response.data;
}

/**
 * POST /api/documents/upload -> { results, summary }
 * `files` is a list of File objects. `onProgress` gets a number 0-100.
 */
export async function uploadDocuments(files, onProgress) {
  const form = new FormData();

  // The backend expects the form field to be named "files".
  for (const file of files) {
    form.append("files", file);
  }

  // We do not set Content-Type ourselves: the browser adds it
  // together with the boundary that file uploads need.
  const response = await client.post("/documents/upload", form, {
    timeout: UPLOAD_TIMEOUT_MS,
    onUploadProgress: (event) => {
      if (onProgress && event.total) {
        onProgress(Math.round((event.loaded * 100) / event.total));
      }
    },
  });

  return response.data;
}

/** DELETE /api/documents/:id -> { document_id, deleted, deleted_chunks } */
export async function deleteDocument(documentId) {
  const response = await client.delete(`/documents/${encodeURIComponent(documentId)}`);
  return response.data;
}

/** POST /api/search -> { query, no_match, message, results } */
export async function searchDocuments({ query, documentId = null, topK = null }) {
  const payload = { query };

  if (documentId) {
    payload.document_id = documentId;
  }

  if (topK) {
    payload.top_k = topK;
  }

  const response = await client.post("/search", payload);
  return response.data;
}