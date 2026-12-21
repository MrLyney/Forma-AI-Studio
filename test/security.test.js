import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const tempDataDir = await mkdtemp(join(tmpdir(), "forma-sec-test-"));
process.env.FORMA_DATA_DIR = tempDataDir;
process.env.SMTP_HOST = "";
process.env.SMTP_USER = "";
process.env.SMTP_PASS = "";

const { app, authDatabase } = await import("../src/server/app.js");

let server;
let baseUrl;

test.before(async () => {
    await new Promise((resolve) => {
        server = app.listen(0, "127.0.0.1", () => {
            const addr = server.address();
            baseUrl = `http://127.0.0.1:${addr.port}`;
            resolve();
        });
    });
});

test.after(async () => {
    await new Promise((resolve) => server.close(resolve));
    authDatabase.close();
    await rm(tempDataDir, { recursive: true, force: true });
});

test("sends strict security headers and disables x-powered-by", async () => {
    const res = await fetch(`${baseUrl}/api/health`);
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("x-powered-by"), null);
    assert.equal(res.headers.get("x-content-type-options"), "nosniff");
    assert.equal(res.headers.get("x-frame-options"), "DENY");
    assert.equal(res.headers.get("referrer-policy"), "no-referrer");
    assert.equal(res.headers.get("cross-origin-opener-policy"), "same-origin");
    assert.equal(res.headers.get("cross-origin-resource-policy"), "same-origin");
    assert.equal(res.headers.get("cache-control"), "no-store");
    const csp = res.headers.get("content-security-policy") || "";
    assert.match(csp, /script-src 'self'/);
    assert.match(csp, /object-src 'none'/);
    assert.match(csp, /frame-ancestors 'none'/);
});

test("blocks cross-origin and cross-site CSRF state-changing requests", async () => {
    const crossOrigin = await fetch(`${baseUrl}/api/auth/login`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            Origin: "https://evil.example"
        },
        body: JSON.stringify({ email: "a@b.com", password: "password1234" })
    });
    assert.equal(crossOrigin.status, 403);

    const crossSite = await fetch(`${baseUrl}/api/auth/login`, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Sec-Fetch-Site": "cross-site"
        },
        body: JSON.stringify({ email: "a@b.com", password: "password1234" })
    });
    assert.equal(crossSite.status, 403);
});

test("requires authentication for private chats, models, and uploaded files", async () => {
    const chatsRes = await fetch(`${baseUrl}/api/chats`);
    assert.equal(chatsRes.status, 401);

    const modelsRes = await fetch(`${baseUrl}/api/models`);
    assert.equal(modelsRes.status, 401);

    const uploadRes = await fetch(`${baseUrl}/uploads/sample.png`);
    assert.equal(uploadRes.status, 401);
});

test("sets HttpOnly SameSite=Strict cookie on register and rejects invalid chat UUIDs", async () => {
    const reg = await fetch(`${baseUrl}/api/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            email: "tester@example.com",
            username: "tester_one",
            dateOfBirth: "2000-01-15",
            password: "StrongPassword123!"
        })
    });
    assert.equal(reg.status, 201);
    const setCookie = reg.headers.get("set-cookie") || "";
    assert.match(setCookie, /forma_session=/);
    assert.match(setCookie, /HttpOnly/i);
    assert.match(setCookie, /SameSite=Strict/i);

    const cookiePair = setCookie.split(";")[0];
    const badPatch = await fetch(`${baseUrl}/api/chats/not-a-uuid`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Cookie: cookiePair },
        body: JSON.stringify({ title: "x" })
    });
    assert.equal(badPatch.status, 400);

    const badJson = await fetch(`${baseUrl}/api/chats`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: cookiePair },
        body: "{broken-json"
    });
    assert.equal(badJson.status, 400);
    const errBody = await badJson.json();
    assert.equal(typeof errBody.error, "string");
});

test("enforces auth rate limit after repeated failed login attempts", async () => {
    let lastRes;
    for (let i = 0; i < 10; i++) {
        lastRes = await fetch(`${baseUrl}/api/auth/login`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email: "nobody@example.com", password: "wrongpassword123" })
        });
        if (lastRes.status === 429) break;
    }
    assert.equal(lastRes.status, 429);
    assert.ok(Number(lastRes.headers.get("retry-after")) >= 1);
});
