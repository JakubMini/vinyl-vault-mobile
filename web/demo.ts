/**
 * Made-up records, shown when the vault refuses the request (locally, Access is not in front, so
 * it always does). Nothing here comes from or goes to the vault. Q–T is left empty on purpose, so
 * the empty divider can be seen.
 */
import type { CollectionResponse, Grade, ListedRecord, RecordDetail } from "./types";

type Seed = [title: string, artist: string, year: number, pounds: number, change: number, plays: number, art: string, media?: Grade, sleeve?: Grade, paid?: number];

const SEEDS: Seed[] = [
  ["Low Tide Radio", "Marisol Vey", 1979, 84, 6.2, 12, "sun", "NM", "VG+", 22],
  ["Blue Hour Sessions", "Odell Park Quartet", 1961, 212, 14.5, 23, "bluehour", "VG+", "VG", 45],
  ["Paper Moons", "June Arlo", 1972, 58, 1.2, 41, "moons"],
  ["Static Bloom", "Hollis Grey", 1994, 27, -1.5, 6, "rings"],
  ["Southbound", "The Larkin Brothers", 1968, 140, 2.4, 9, "stripes", "VG+", "VG+", 60],
  ["Neon Psalms", "Velvet Choir", 1987, 18, -0.9, 3, "neon"],
  ["Quiet Machines", "Ada Kessler", 1981, 36, 0, 2, "minimal"],
  ["Sunday Coast", "The Wren Sisters", 1975, 44, 0.8, 15, "coast"],
  ["Concrete Gardens", "Brutal Moss", 1983, 52, 1.1, 4, "grid"],
  ["Ember & Ash", "Delia Fane", 1977, 96, 3, 7, "ember", "NM", "NM", 30],
  ["Harbour Lights", "Elsie Marr", 1966, 31, 0.4, 11, "sunset"],
  ["Night Ferry", "Nils Ostberg", 1971, 22, -0.3, 1, "type"],
  ["Copper Field", "Ida Brandt", 1974, 39, 0.6, 5, "type"],
  ["Slow Signals", "Kit Lowry", 1990, 25, 0, 8, "type"],
  ["Glass Houses", "Faye Okon", 1969, 64, 2.1, 2, "type"],
  ["Mono Lake", "Wes Ulrich", 1985, 19, -0.4, 0, "type"],
  ["Tin Roof Hymns", "Cora Dale", 1963, 77, 1.9, 3, "type"],
  ["Overpass", "Lena Kurz", 1992, 15, 0.2, 14, "type"],
  ["Afterglow Club", "Bix Amari", 1958, 120, 4.4, 1, "type"],
  ["Weather Report Live", "Gus Ellery", 1976, 28, -0.6, 5, "type"],
  ["Fog Lamps", "Patti Nwosu", 1980, 33, 0.3, 9, "type"],
  ["Long Way Down", "Ezra Hale", 1973, 47, 0.9, 6, "type"],
  ["Driftwood Choir", "Ulla Voss", 1967, 55, 1.4, 4, "type"],
  ["Small Hours", "Maya Ruiz", 1989, 21, 0.1, 10, "type"],
];

const p = (pounds: number) => Math.round(pounds * 100);

export const DEMO_RECORDS: ListedRecord[] = SEEDS.map(([title, artist, year, value, change, plays, art, media = "VG+", sleeve = "VG", paid], i) => ({
  id: i + 1,
  discogs_release_id: null,
  artist,
  title,
  label: null,
  catalogue_number: null,
  year,
  format: "LP",
  media_condition: media,
  sleeve_condition: sleeve,
  purchase_price_minor: paid === undefined ? null : p(paid),
  purchase_currency: paid === undefined ? null : "GBP",
  purchased_on: paid === undefined ? null : "2019-06-01",
  current_value_minor: p(value),
  current_currency: "GBP",
  current_lowest_listing_minor: p(value * 0.9),
  current_num_for_sale: 2 + (i % 7),
  cover_image_url: null,
  thumb_url: null,
  discogs_added_at: new Date(Date.UTC(2025, 0, 1) + i * 9 * 86_400_000).toISOString(),
  created_at: new Date(Date.UTC(2025, 0, 1) + i * 9 * 86_400_000).toISOString(),
  play_count: plays,
  last_played_at: plays ? new Date(Date.UTC(2026, 11, 2) - i * 86_400_000).toISOString() : null,
  change_30d_minor: p(change),
  art,
}));

const total = DEMO_RECORDS.reduce((sum, r) => sum + (r.current_value_minor ?? 0), 0);
const moved = DEMO_RECORDS.reduce((sum, r) => sum + (r.change_30d_minor ?? 0), 0);

export function demoCollection(now = new Date()): CollectionResponse {
  const daily = Array.from({ length: 30 }, (_, i) => {
    const day = new Date(now.getTime() - (29 - i) * 86_400_000).toISOString().slice(0, 10);
    return { day, total_minor: Math.round(total - moved * (1 - i / 29)) };
  });
  return { currency: "GBP", total_minor: total, record_count: DEMO_RECORDS.length, daily };
}

/** A month of daily prices that end at today's value, wobbling on the way. */
export function demoDetail(record: ListedRecord, now = new Date()): RecordDetail {
  const end = record.current_value_minor ?? 0;
  const start = end - (record.change_30d_minor ?? 0);
  const valuations = Array.from({ length: 30 }, (_, i) => {
    const t = i / 29;
    const wobble = Math.sin((record.id + 1) * 1.7 + i * 0.9) * end * 0.012 * (1 - t);
    return { valued_at: new Date(now.getTime() - (29 - i) * 86_400_000).toISOString(), currency: "GBP", value_minor: Math.round(start + (end - start) * t + wobble) };
  }).reverse();
  return { ...record, valuations, discogs_url: null };
}
