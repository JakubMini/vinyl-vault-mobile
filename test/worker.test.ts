import { exports } from "cloudflare:workers";
import { sign } from "hono/jwt";
import { http, HttpResponse } from "msw";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";

import { forgetAccessKeys } from "../src/access";
import { network } from "./network";

// Matches vitest.config.ts.
const TEAM = "https://mobile-test.cloudflareaccess.com";
const AUD = "test-access-aud";

let privateJwk: JsonWebKey;
let publicJwk: JsonWebKey;

beforeAll(async () => {
  const pair = (await crypto.subtle.generateKey(
    { name: "RSASSA-PKCS1-v1_5", modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: "SHA-256" },
    true,
    ["sign", "verify"],
  )) as CryptoKeyPair;
  privateJwk = (await crypto.subtle.exportKey("jwk", pair.privateKey)) as JsonWebKey;
  publicJwk = (await crypto.subtle.exportKey("jwk", pair.publicKey)) as JsonWebKey;
});

beforeEach(() => {
  forgetAccessKeys();
  network.use(http.get(`${TEAM}/cdn-cgi/access/certs`, () => HttpResponse.json({ keys: [{ ...publicJwk, kid: "k1", alg: "RS256" }] })));
});

async function accessToken(claims: Record<string, unknown> = {}): Promise<string> {
  const now = Math.floor(Date.now() / 1000);
  const payload = { aud: [AUD], iss: TEAM, sub: "user-1", iat: now, nbf: now, exp: now + 600, ...claims };
  return sign(payload, { ...privateJwk, kid: "k1", alg: "RS256" } as Parameters<typeof sign>[1], "RS256");
}

const get = (path: string, token?: string) =>
  exports.default.fetch(`https://mobile.example${path}`, { headers: token ? { "Cf-Access-Jwt-Assertion": token } : {} });

describe("the API gate", () => {
  it("forwards a signed-in GET to the vault with the API key", async () => {
    const response = await get("/api/records?limit=1000", await accessToken());
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ url: "https://vault/api/records?limit=1000", method: "GET", authorization: "Bearer test-vault-key" });
  });

  it("refuses a request without a login", async () => {
    expect((await get("/api/records")).status).toBe(401);
  });

  it("refuses a token for another Access application", async () => {
    expect((await get("/api/records", await accessToken({ aud: ["someone-else"] }))).status).toBe(401);
  });

  it("refuses an expired token", async () => {
    expect((await get("/api/records", await accessToken({ exp: Math.floor(Date.now() / 1000) - 60 }))).status).toBe(401);
  });

  it("refuses anything but GET, even signed in", async () => {
    const response = await exports.default.fetch("https://mobile.example/api/records/1", { method: "DELETE", headers: { "Cf-Access-Jwt-Assertion": await accessToken() } });
    expect(response.status).toBe(405);
  });

  it("answers 503 when Access's keys cannot be fetched", async () => {
    network.use(http.get(`${TEAM}/cdn-cgi/access/certs`, () => new HttpResponse(null, { status: 500 })));
    expect((await get("/api/records", await accessToken())).status).toBe(503);
  });
});
