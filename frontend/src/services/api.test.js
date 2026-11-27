import assert from "node:assert/strict";
import { afterEach, beforeEach, test } from "node:test";
import { api } from "./api.js";

const originalFetch = globalThis.fetch;
const originalLocalStorage = globalThis.localStorage;

beforeEach(() => {
  globalThis.localStorage = {
    getItem: () => "saved-post-test-token",
  };
});

afterEach(() => {
  globalThis.fetch = originalFetch;
  if (originalLocalStorage === undefined) {
    delete globalThis.localStorage;
  } else {
    globalThis.localStorage = originalLocalStorage;
  }
});

test("saved-post retrieval uses the authenticated user's endpoint", async () => {
  let requestUrl;
  let requestOptions;
  globalThis.fetch = async (url, options) => {
    requestUrl = url;
    requestOptions = options;
    return new Response(
      JSON.stringify({
        success: true,
        posts: [{ id: "post-id", hasSaved: true, isSaved: true }],
      }),
      { status: 200, headers: { "Content-Type": "application/json" } },
    );
  };

  const response = await api.getMySavedPosts();

  assert.equal(requestUrl, "/api/users/me/saved-posts");
  assert.equal(
    requestOptions.headers.Authorization,
    "Bearer saved-post-test-token",
  );
  assert.equal(response.posts[0].hasSaved, true);
  assert.equal(response.posts[0].isSaved, true);
});

test("save and unsave use the same post endpoint and return persisted state", async () => {
  const requests = [];
  globalThis.fetch = async (url, options) => {
    requests.push({ url, method: options.method });
    const saved = options.method === "POST";
    return new Response(JSON.stringify({ success: true, saved, isSaved: saved }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };

  const saveResponse = await api.savePost("post-id");
  const unsaveResponse = await api.unsavePost("post-id");

  assert.deepEqual(requests, [
    { url: "/api/posts/post-id/save", method: "POST" },
    { url: "/api/posts/post-id/save", method: "DELETE" },
  ]);
  assert.equal(saveResponse.isSaved, true);
  assert.equal(unsaveResponse.isSaved, false);
});
