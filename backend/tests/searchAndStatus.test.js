// backend/tests/searchAndStatus.test.js

import assert from "node:assert/strict";
import test from "node:test";

import { createApp } from "../src/app.js";
import { parseSearchRequest } from "../src/controllers/searchController.js";
import { AppError } from "../src/middleware/errorHandler.js";

// Starts an app on a free port, runs the test, then stops the app.
async function withServer(app, run) {
  const server = app.listen(0, "127.0.0.1");

  await new Promise((resolve) => server.once("listening", resolve));

  try {
    await run(`http://127.0.0.1:${server.address().port}`);
  } finally {
    server.closeAllConnections();
    await new Promise((resolve) => server.close(resolve));
  }
}

// A pretend Python client that remembers how it was called.
function fakeClient(overrides = {}) {
  const calls = [];

  return {
    calls,
    search: async (args) => {
      calls.push(args);
      return { query: args.query, no_match: false, message: "m", results: [] };
    },
    health: async () => ({ status: "ok", model: "fake-model", chunk_count: 7 }),
    ...overrides,
  };
}

function isInvalidRequest(error) {
  return (
    error instanceof AppError &&
    error.statusCode === 400 &&
    error.code === "INVALID_REQUEST"
  );
}

function postSearch(baseUrl, body) {
  return fetch(`${baseUrl}/api/search`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
}

test("parseSearchRequest accepts a minimal and a full request", () => {
  assert.deepEqual(parseSearchRequest({ query: "  cats  " }), {
    query: "cats",
    documentId: null,
    topK: null,
  });

  assert.deepEqual(
    parseSearchRequest({ query: "cats", document_id: "abc-123", top_k: 5 }),
    { query: "cats", documentId: "abc-123", topK: 5 }
  );
});

test("parseSearchRequest rejects bodies that are not objects", () => {
  for (const body of [undefined, null, "text", [], 5]) {
    assert.throws(() => parseSearchRequest(body), isInvalidRequest);
  }
});

test("parseSearchRequest rejects a missing or oversized query", () => {
  for (const body of [{}, { query: 5 }, { query: "   " }, { query: "a".repeat(2001) }]) {
    assert.throws(() => parseSearchRequest(body), isInvalidRequest);
  }
});

test("parseSearchRequest rejects a bad document_id or top_k", () => {
  const bad = [
    { query: "x", document_id: "../evil" },
    { query: "x", document_id: 5 },
    { query: "x", top_k: 0 },
    { query: "x", top_k: 21 },
    { query: "x", top_k: 2.5 },
    { query: "x", top_k: "3" },
  ];

  for (const body of bad) {
    assert.throws(() => parseSearchRequest(body), isInvalidRequest);
  }
});

test("search passes the cleaned values to the Python client", async () => {
  const client = fakeClient();

  await withServer(createApp({ semanticClient: client }), async (baseUrl) => {
    const response = await postSearch(baseUrl, { query: "  cats  ", top_k: 3 });
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.no_match, false);
    assert.deepEqual(client.calls, [{ query: "cats", documentId: null, topK: 3 }]);
  });
});

test("an invalid search body gives 400 and never reaches Python", async () => {
  const client = fakeClient();

  await withServer(createApp({ semanticClient: client }), async (baseUrl) => {
    const response = await postSearch(baseUrl, {});
    const body = await response.json();

    assert.equal(response.status, 400);
    assert.equal(body.error.code, "INVALID_REQUEST");
    assert.equal(client.calls.length, 0);
  });
});

test("Python being down gives 503 on search", async () => {
  const client = fakeClient({
    search: async () => {
      throw new AppError(503, "SEMANTIC_SERVICE_UNAVAILABLE", "Not reachable.");
    },
  });

  await withServer(createApp({ semanticClient: client }), async (baseUrl) => {
    const response = await postSearch(baseUrl, { query: "cats" });
    const body = await response.json();

    assert.equal(response.status, 503);
    assert.equal(body.error.code, "SEMANTIC_SERVICE_UNAVAILABLE");
  });
});

test("status reports a working Python service", async () => {
  await withServer(createApp({ semanticClient: fakeClient() }), async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/status`);
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.equal(body.backend, "ok");
    assert.equal(typeof body.database, "string");
    assert.deepEqual(body.semantic, { status: "ok", model: "fake-model", chunk_count: 7 });
  });
});

test("status reports an unreachable Python service without failing", async () => {
  const client = fakeClient({
    health: async () => {
      throw new AppError(503, "SEMANTIC_SERVICE_UNAVAILABLE", "Not reachable.");
    },
  });

  await withServer(createApp({ semanticClient: client }), async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/status`);
    const body = await response.json();

    assert.equal(response.status, 200);
    assert.deepEqual(body.semantic, { status: "unreachable" });
  });
});