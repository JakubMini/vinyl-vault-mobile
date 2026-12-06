/**
 * The parts of the vault's API this app reads. They match vinyl-value-vault's src/api-types.ts
 * (ApiRecord, ListedRecord, RecordDetail, CollectionResponse, RecordsPage); copy changes across.
 */
export type Grade = "M" | "NM" | "VG+" | "VG" | "G+" | "G" | "F" | "P";

export interface ListedRecord {
  id: number;
  discogs_release_id: number | null;
  artist: string;
  title: string;
  label: string | null;
  catalogue_number: string | null;
  year: number | null;
  format: string | null;
  media_condition: Grade;
  sleeve_condition: Grade;
  purchase_price_minor: number | null;
  purchase_currency: string | null;
  purchased_on: string | null;
  current_value_minor: number | null;
  current_currency: string | null;
  current_lowest_listing_minor: number | null;
  current_num_for_sale: number | null;
  cover_image_url: string | null;
  thumb_url: string | null;
  discogs_added_at: string | null;
  created_at: string;
  play_count: number;
  last_played_at: string | null;
  /** Value now minus value 30 days ago. */
  change_30d_minor: number | null;
  /** Demo records only: which drawn cover to show, as they have no Discogs image. */
  art?: string;
}

export interface ValuationPoint {
  valued_at: string;
  currency: string;
  value_minor: number;
}

export interface RecordDetail extends ListedRecord {
  /** Newest first. */
  valuations: ValuationPoint[];
  discogs_url: string | null;
}

export interface DailyTotal {
  day: string;
  total_minor: number;
}

export interface CollectionResponse {
  currency: string;
  total_minor: number;
  record_count: number;
  /** One total per day, oldest first. */
  daily: DailyTotal[];
}

export interface RecordsPage {
  records: ListedRecord[];
  total: number;
}
