/**
 * Reading the vault through this app's Worker (/api/*). Read-only, like the Worker.
 *
 * A 401 means this Worker refused the request: locally, where Access is not in front, it always
 * does, so the app shows demo records and says so. Anything else that is not data (a 5xx, no
 * connection, Access sending the request to its login page) is an error the app shows as such.
 */
import { DEMO_RECORDS, demoCollection, demoDetail } from "./demo";
import type { CollectionResponse, ListedRecord, RecordDetail, RecordsPage } from "./types";

export interface Vault {
  source: "vault" | "demo";
  collection: CollectionResponse;
  records: ListedRecord[];
}

/** The vault did not answer with data. signedOut: the Access login has run out. */
export class VaultDown extends Error {
  override name = "VaultDown";
  constructor(
    message: string,
    readonly signedOut = false,
  ) {
    super(message);
  }
}

type Fetcher = (input: string, init?: RequestInit) => Promise<Response>;
const browserFetch: Fetcher = (input, init) => fetch(input, init);

const PAGE = 250;

async function get<T>(path: string, fetcher: Fetcher): Promise<T | "refused"> {
  let response: Response;
  try {
    // manual: an expired Access login answers with a redirect to its login page, which fetch cannot follow.
    response = await fetcher(`/api${path}`, { redirect: "manual", headers: { Accept: "application/json" } });
  } catch (error) {
    throw new VaultDown(`No connection: ${error instanceof Error ? error.message : String(error)}`);
  }
  // A cast because the tests type-check this file with workerd's Response, which has no "opaqueredirect".
  if ((response.type as string) === "opaqueredirect" || (response.status >= 300 && response.status < 400)) throw new VaultDown("The sign-in has run out", true);
  if (response.status === 401) return "refused";
  if (!response.ok) throw new VaultDown(`The vault answered ${response.status}`);
  return (await response.json()) as T;
}

/** The collection's totals and every record, a page at a time so the loading screen can count. */
export async function loadVault(onProgress: (loaded: number, total: number) => void, fetcher: Fetcher = browserFetch): Promise<Vault> {
  const collection = await get<CollectionResponse>("/collection?days=30", fetcher);
  if (collection === "refused") return { source: "demo", collection: demoCollection(), records: DEMO_RECORDS };

  const records: ListedRecord[] = [];
  let total = collection.record_count;
  onProgress(0, total);
  while (records.length < total) {
    const page = await get<RecordsPage>(`/records?limit=${PAGE}&offset=${records.length}`, fetcher);
    if (page === "refused") throw new VaultDown("The sign-in has run out", true);
    records.push(...page.records);
    total = page.total;
    onProgress(records.length, total);
    if (page.records.length === 0) break;
  }
  return { source: "vault", collection, records };
}

/** One record with its price history, for the back of the sleeve. */
export async function loadDetail(record: ListedRecord, source: Vault["source"], fetcher: Fetcher = browserFetch): Promise<RecordDetail> {
  if (source === "demo") return demoDetail(record);
  const detail = await get<RecordDetail>(`/records/${record.id}?limit=60`, fetcher);
  if (detail === "refused") throw new VaultDown("The sign-in has run out", true);
  return detail;
}
