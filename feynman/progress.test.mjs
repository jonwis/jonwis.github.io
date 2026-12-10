import assert from "node:assert/strict";
import test from "node:test";
import {
    COOKIE_NAME,
    MAX_AGE,
    formatTime,
    progressCookie,
    readProgress,
} from "./progress.js";

const ids = new Set(["FLP_1_01", "FLP_S64_01"]);
const saved = { v: 1, id: "FLP_S64_01", time: 3723.75 };

test("cookie round-trip preserves recording identity and fractional seconds", () => {
    const cookie = progressCookie(saved, "/project/feynman/", true);
    assert.deepEqual(readProgress(`unrelated=x; ${cookie}`, ids), saved);
    assert.match(cookie, /Path=\/project\/feynman\/; Max-Age=31536000; SameSite=Lax; Secure$/);
    assert.ok(cookie.length < 4096);
});

test("missing and similarly named cookies do not restore an unrelated value", () => {
    assert.equal(readProgress("", ids), null);
    assert.equal(readProgress(`${COOKIE_NAME}-other=abc; theme=dark`, ids), null);
});

test("invalid saved positions are rejected explicitly", () => {
    for (const value of [
        "%",
        "not-json",
        "null",
        JSON.stringify({ ...saved, v: 2 }),
        JSON.stringify({ ...saved, id: "removed-recording" }),
        JSON.stringify({ ...saved, time: -1 }),
        JSON.stringify({ ...saved, time: "12" }),
        JSON.stringify({ ...saved, time: null }),
        '{"v":1,"id":"FLP_1_01","time":1e999}',
    ]) {
        assert.throws(() => readProgress(`${COOKIE_NAME}=${value}`, ids));
    }
});

test("HTTP preview can save cookies and deletion uses the same path", () => {
    const cookie = progressCookie(saved, "/feynman/", false);
    assert.doesNotMatch(cookie, /; Secure/);
    assert.match(cookie, new RegExp(`Max-Age=${MAX_AGE}`));
    assert.match(
        progressCookie({}, "/feynman/", true, 0),
        /Path=\/feynman\/; Max-Age=0; SameSite=Lax; Secure$/,
    );
});

test("timestamps remain readable across minute and hour boundaries", () => {
    assert.equal(formatTime(0), "0:00");
    assert.equal(formatTime(65.9), "1:05");
    assert.equal(formatTime(3723.75), "1:02:03");
});
