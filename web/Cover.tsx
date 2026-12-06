import { useState } from "react";

import type { ListedRecord } from "./types";

/**
 * A record's sleeve art: the Discogs image when there is one, otherwise a drawn cover. The demo
 * records name a drawing (record.art); real records without an image get a typographic one.
 */
export function Cover({ record, eager = false }: { record: ListedRecord; eager?: boolean }) {
  const [failed, setFailed] = useState(false);
  const src = record.cover_image_url ?? record.thumb_url;
  if (src && !failed) {
    return (
      <img className="cover" src={src} alt="" draggable={false} loading={eager ? "eager" : "lazy"} decoding="async" referrerPolicy="no-referrer" onError={() => setFailed(true)} />
    );
  }
  return <Drawn record={record} />;
}

const SERIF = "Georgia, 'Times New Roman', serif";
const DISPLAY = "'Big Shoulders Display', Impact, sans-serif";
const MONO = "'Martian Mono', ui-monospace, monospace";

function Drawn({ record }: { record: ListedRecord }) {
  const { title, artist } = record;
  const art = record.art ?? "type";
  return (
    <svg className="cover" viewBox="0 0 100 100" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {art === "sun" && (
        <>
          <rect width="100" height="100" fill="#EDE4CF" />
          <text x="7" y="10" fontFamily={MONO} fontWeight="700" fontSize="3.6" fill="#2a241c">{artist.toUpperCase()}</text>
          <circle cx="50" cy="50" r="23" fill="#E85A2A" />
          <rect y="58" width="100" height="42" fill="#1F7A86" />
          {[63, 69, 75, 81].map((y) => <rect key={y} x="0" y={y} width="100" height="1.4" fill="#CFE3E3" />)}
          <text x="8" y="94" fontFamily={SERIF} fontStyle="italic" fontSize="8" fill="#EDE4CF" opacity="0.9">{title}</text>
        </>
      )}
      {art === "bluehour" && (
        <>
          <rect width="100" height="100" fill="#13305A" />
          <text x="6" y="38" fontFamily={DISPLAY} fontWeight="900" fontSize="36" fill="#8FB8F0">BLUE</text>
          <text x="6" y="68" fontFamily={DISPLAY} fontWeight="900" fontSize="36" fill="#8FB8F0">HOUR</text>
          <text x="7" y="80" fontFamily={MONO} fontWeight="700" fontSize="4.2" fill="#fff">SESSIONS</text>
          <text x="7" y="92" fontFamily={MONO} fontSize="3.2" fill="#8FB8F0">{artist.toUpperCase()}</text>
          <rect x="88" width="5" height="100" fill="#E9A23B" />
        </>
      )}
      {art === "moons" && (
        <>
          <rect width="100" height="100" fill="#EFE9DC" />
          <circle cx="24" cy="28" r="11" fill="#1B1916" />
          <path d="M50 17a11 11 0 1 0 0 22a6 11 0 1 1 0-22z" fill="#1B1916" />
          <path d="M76 17a11 11 0 0 1 0 22z" fill="#1B1916" />
          <circle cx="76" cy="28" r="11" fill="none" stroke="#1B1916" strokeWidth="1.5" />
          <text x="8" y="70" fontFamily={SERIF} fontSize="13" fill="#1B1916">{title}</text>
          <text x="8" y="80" fontFamily={MONO} fontSize="3.4" fill="#57524a">{artist}</text>
        </>
      )}
      {art === "rings" && (
        <>
          <rect width="100" height="100" fill="#131313" />
          {[6, 11, 16, 21, 26].map((r) => <circle key={r} cx="38" cy="42" r={r} fill="none" stroke="#C8D63B" strokeWidth="1.2" />)}
          <text x="8" y="88" fontFamily={SERIF} fontStyle="italic" fontSize="10" fill="#E8E6DA">{title.toLowerCase()}</text>
          <text x="8" y="10" fontFamily={MONO} fontSize="3.2" fill="#C8D63B">{artist.toUpperCase()}</text>
        </>
      )}
      {art === "stripes" && (
        <>
          <rect width="100" height="100" fill="#E9B949" />
          <polygon points="0,62 100,30 100,48 0,80" fill="#C2462E" />
          <polygon points="0,80 100,48 100,66 0,98" fill="#2F5D46" />
          <polygon points="0,98 100,66 100,84 0,116" fill="#F1E6CF" />
          <text x="7" y="16" fontFamily={DISPLAY} fontWeight="900" fontSize="12" fill="#1E1A14">{title.toUpperCase()}</text>
          <text x="7" y="23" fontFamily={MONO} fontWeight="700" fontSize="3.2" fill="#1E1A14">{artist.toUpperCase()}</text>
        </>
      )}
      {art === "neon" && (
        <>
          <rect width="100" height="100" fill="#13091F" />
          {[0, 1, 2, 3, 4, 5, 6].map((i) => <rect key={i} x="8" y={14 + i * 5} width={58 - i * 6} height="2.4" fill={i % 2 ? "#D63CF0" : "#6E4CF5"} />)}
          <text x="8" y="70" fontFamily={DISPLAY} fontWeight="900" fontSize="17" fill="#fff">NEON</text>
          <text x="8" y="86" fontFamily={DISPLAY} fontWeight="900" fontSize="17" fill="#fff">PSALMS</text>
        </>
      )}
      {art === "minimal" && (
        <>
          <rect width="100" height="100" fill="#F2F1EC" />
          <rect x="30" y="30" width="40" height="40" fill="#fff" stroke="#d7d5cc" />
          <rect x="40" y="49" width="20" height="2" fill="#1B1916" />
          <circle cx="64" cy="36" r="2.4" fill="#D8402C" />
          <text x="8" y="88" fontFamily={MONO} fontSize="3.6" fill="#1B1916">{title}</text>
          <text x="8" y="93" fontFamily={MONO} fontSize="3" fill="#8a867c">{artist}</text>
        </>
      )}
      {art === "coast" && (
        <>
          <rect width="100" height="45" fill="#F4C7A1" />
          <rect y="45" width="100" height="30" fill="#3F7F95" />
          <rect y="75" width="100" height="25" fill="#E8D7B0" />
          <circle cx="70" cy="45" r="12" fill="#F08A4B" />
          <rect y="45" width="100" height="30" fill="#3F7F95" />
          <text x="7" y="90" fontFamily={DISPLAY} fontWeight="900" fontSize="11" fill="#2b2a26">{title.toUpperCase()}</text>
          <text x="7" y="12" fontFamily={MONO} fontSize="3.2" fill="#5b3a26">{artist.toUpperCase()}</text>
        </>
      )}
      {art === "grid" && (
        <>
          <rect width="100" height="100" fill="#C9C6BC" />
          {[0, 1, 2].map((c) => [0, 1].map((r) => <rect key={`${c}${r}`} x={10 + c * 28} y={10 + r * 26} width="24" height="22" fill={(c + r) % 2 ? "#5C6656" : "#2E2D2A"} />))}
          <text x="9" y="78" fontFamily={DISPLAY} fontWeight="900" fontSize="13" fill="#1B1916">CONCRETE</text>
          <text x="9" y="91" fontFamily={DISPLAY} fontWeight="900" fontSize="13" fill="#1B1916">GARDENS</text>
        </>
      )}
      {art === "ember" && (
        <>
          <defs>
            <radialGradient id={`ember${record.id}`} cx="45%" cy="42%" r="45%">
              <stop offset="0" stopColor="#F08A3A" />
              <stop offset="0.45" stopColor="#8E2E12" />
              <stop offset="1" stopColor="#1A0F0A" />
            </radialGradient>
          </defs>
          <rect width="100" height="100" fill={`url(#ember${record.id})`} />
          <text x="8" y="86" fontFamily={SERIF} fontSize="12" fill="#F3E3CF">{title}</text>
          <text x="8" y="93" fontFamily={MONO} fontSize="3" fill="#d9a888">{artist.toUpperCase()}</text>
        </>
      )}
      {art === "sunset" && (
        <>
          <defs>
            <linearGradient id={`sunset${record.id}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#F05A7E" />
              <stop offset="1" stopColor="#F5B04A" />
            </linearGradient>
          </defs>
          <rect width="100" height="100" fill={`url(#sunset${record.id})`} />
          <path d="M28 70a22 22 0 0 1 44 0z" fill="#FCE6A8" />
          {[72, 77, 82].map((y) => <rect key={y} x="20" y={y} width="60" height="1.6" fill="#FCE6A8" opacity="0.7" />)}
          <text x="8" y="22" fontFamily={SERIF} fontStyle="italic" fontSize="11" fill="#3b1730">{title}</text>
          <text x="8" y="94" fontFamily={MONO} fontSize="3.2" fill="#3b1730">{artist.toUpperCase()}</text>
        </>
      )}
      {art === "type" && <Typographic record={record} />}
    </svg>
  );
}

/** Title set big on a colour picked from the record's id, for anything without art. */
function Typographic({ record }: { record: ListedRecord }) {
  const hue = (record.id * 47) % 360;
  const words = record.title.toUpperCase().split(/\s+/);
  const lines: string[] = [];
  for (const word of words) {
    const last = lines.at(-1);
    if (last !== undefined && (last + " " + word).length <= 9) lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  const shown = lines.slice(0, 4);
  const size = Math.min(22, 92 / Math.max(...shown.map((l) => l.length)) * 1.7);
  return (
    <>
      <rect width="100" height="100" fill={`hsl(${hue} 32% 28%)`} />
      <rect x="0" y="0" width="100" height="8" fill={`hsl(${(hue + 40) % 360} 45% 60%)`} />
      {shown.map((line, i) => (
        <text key={i} x="7" y={30 + i * size * 0.95} fontFamily={DISPLAY} fontWeight="900" fontSize={size} fill={`hsl(${hue} 30% 90%)`}>{line}</text>
      ))}
      <text x="7" y="93" fontFamily={MONO} fontSize="3.4" fill={`hsl(${hue} 20% 80%)`}>{record.artist.toUpperCase()}</text>
    </>
  );
}
