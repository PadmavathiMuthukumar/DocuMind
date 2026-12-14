// backend/tests/documentRoutes.test.js

import assert from "node:assert/strict";
import test from "node:test";

import { createApp } from "../src/app.js";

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

test("GET with an invalid id gives 400 INVALID_DOCUMENT_ID", async () => {
  await withServer(createApp(), async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/documents/bad.id`);
    const body = await response.json();

    assert.equal(response.status, 400);
    assert.equal(body.error.code, "INVALID_DOCUMENT_ID");
  });
});

test("DELETE with an invalid id gives 400 INVALID_DOCUMENT_ID", async () => {
  await withServer(createApp(), async (baseUrl) => {
    const response = await fetch(`${baseUrl}/api/documents/bad.id`, { method: "DELETE" });
    const body = await response.json();

    assert.equal(response.status, 400);
    assert.equal(body.error.code, "INVALID_DOCUMENT_ID");
  });
});