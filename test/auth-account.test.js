import test from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const tempDataDir = await mkdtemp(join(tmpdir(), "forma-acct-test-"));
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

test("supports email verification on register, username update, email change, and password change", async () => {
    const codeResp = await fetch(`${baseUrl}/api/auth/send-code`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ purpose: "register", email: "alice@example.com" })
    });
    assert.equal(codeResp.status, 200);
    const codeData = await codeResp.json();
    assert.match(String(codeData.devCode || ""), /^\d{6}$/);

    const badReg = await fetch(`${baseUrl}/api/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            email: "alice@example.com",
            username: "Alice",
            dateOfBirth: "1998-05-10",
            password: "InitialPassword123!",
            verificationCode: "000000"
        })
    });
    assert.equal(badReg.status, 400);

    const reg = await fetch(`${baseUrl}/api/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
            email: "alice@example.com",
            username: "Alice",
            dateOfBirth: "1998-05-10",
            password: "InitialPassword123!",
            verificationCode: codeData.devCode
        })
    });
    assert.equal(reg.status, 201);
    const cookie = (reg.headers.get("set-cookie") || "").split(";")[0];
    assert.match(cookie, /^forma_session=/);

    const nameRes = await fetch(`${baseUrl}/api/auth/account/username`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Cookie: cookie },
        body: JSON.stringify({ username: "Alice_Updated" })
    });
    assert.equal(nameRes.status, 200);
    const nameData = await nameRes.json();
    assert.equal(nameData.user.username, "Alice_Updated");

    const emailCodeRes = await fetch(`${baseUrl}/api/auth/send-code`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: cookie },
        body: JSON.stringify({ purpose: "change_email", email: "alice.new@example.com" })
    });
    assert.equal(emailCodeRes.status, 200);
    const emailCodeData = await emailCodeRes.json();

    const changeEmailRes = await fetch(`${baseUrl}/api/auth/account/email`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Cookie: cookie },
        body: JSON.stringify({
            newEmail: "alice.new@example.com",
            verificationCode: emailCodeData.devCode,
            currentPassword: "InitialPassword123!"
        })
    });
    assert.equal(changeEmailRes.status, 200);
    const changeEmailData = await changeEmailRes.json();
    assert.equal(changeEmailData.user.email, "alice.new@example.com");

    const passCodeRes = await fetch(`${baseUrl}/api/auth/send-code`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Cookie: cookie },
        body: JSON.stringify({ purpose: "change_password" })
    });
    assert.equal(passCodeRes.status, 200);
    const passCodeData = await passCodeRes.json();
    assert.equal(passCodeData.email, "alice.new@example.com");

    const changePassRes = await fetch(`${baseUrl}/api/auth/account/password`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", Cookie: cookie },
        body: JSON.stringify({
            currentPassword: "InitialPassword123!",
            newPassword: "UpdatedPassword456!",
            verificationCode: passCodeData.devCode
        })
    });
    assert.equal(changePassRes.status, 200);

    const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: "alice.new@example.com", password: "UpdatedPassword456!" })
    });
    assert.equal(loginRes.status, 200);
});
