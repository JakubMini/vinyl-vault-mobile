import { describe, expect, it } from "vitest";

import { loadDetail, loadVault, VaultDown } from "../web/api";
import { DEMO_RECORDS } from "../web/demo";
import type { ListedRecord } from "../web/types";

// The app's reads go through a fetcher passed in, so these tests answer them directly and
// nothing reaches the network.
type Answer = (path: string) => Response | Promise<Response>;
const fetcher = (answer: Answer, seen: string[] = []) => async (input: string, init?: RequestInit) => {
  expect(init?.redirect).toBe("manual");
  seen.push(input);
  return answer(input);
};

const record = (id: number) => ({ ...DEMO_RECORDS[0]!, id });

describe("loading the vault", () => {
  it("shows demo records when this Worker refuses the request, as it does locally", async () => {
    const vault = await loadVault(() => {}, fetcher(() => new Response(null, { status: 401 })));
    expect(vault.source).toBe("demo");
    expect(vault.records).toBe(DEMO_RECORDS);
  });

  it("reads every record a page at a time and reports progress", async () => {
    const seen: string[] = [];
    const progress: [number, number][] = [];
    const all = Array.from({ length: 300 }, (_, i) => record(i + 1));
    const answer: Answer = (path) => {
      if (path.startsWith("/api/collection")) return Response.json({ currency: "GBP", total_minor: 1, record_count: 300, daily: [] });
      const offset = Number(new URL(path, "https://x").searchParams.get("offset"));
      return Response.json({ records: all.slice(offset, offset + 250), total: 300 });
    };
    const vault = await loadVault((loaded, total) => progress.push([loaded, total]), fetcher(answer, seen));
    expect(vault.source).toBe("vault");
    expect(vault.records).toHaveLength(300);
    expect(seen).toEqual(["/api/collection?days=30", "/api/records?limit=250&offset=0", "/api/records?limit=250&offset=250"]);
    expect(progress).toEqual([
      [0, 300],
      [250, 300],
      [300, 300],
    ]);
  });

  it("says the vault is down when it answers with an error", async () => {
    const failing = loadVault(() => {}, fetcher(() => new Response("boom", { status: 502 })));
    await expect(failing).rejects.toBeInstanceOf(VaultDown);
    await expect(failing).rejects.toMatchObject({ signedOut: false });
  });

  it("says the vault is down when there is no connection", async () => {
    const offline = loadVault(() => {}, async () => Promise.reject(new TypeError("Failed to fetch")));
    await expect(offline).rejects.toMatchObject({ name: "VaultDown", signedOut: false });
  });

  it("says the sign-in has run out when Access redirects to its login page", async () => {
    const redirected = loadVault(() => {}, fetcher(() => new Response(null, { status: 302, headers: { Location: "https://team.cloudflareaccess.com/login" } })));
    await expect(redirected).rejects.toMatchObject({ name: "VaultDown", signedOut: true });
  });
});

describe("loading one record", () => {
  it("draws demo history without asking the vault", async () => {
    const detail = await loadDetail(DEMO_RECORDS[0] as ListedRecord, "demo", () => Promise.reject(new Error("should not fetch")));
    expect(detail.valuations.length).toBeGreaterThan(0);
  });

  it("asks the vault for the record's history", async () => {
    const seen: string[] = [];
    const detail = await loadDetail(record(7), "vault", fetcher(() => Response.json({ ...record(7), valuations: [], discogs_url: null }), seen));
    expect(seen).toEqual(["/api/records/7?limit=60"]);
    expect(detail.id).toBe(7);
  });
});
