export interface SpotifySong {
  title: string;
  artist: string;
}

export interface SpotifyList {
  name: string;
  songs: SpotifySong[];
}

export interface SpotifyLink {
  kind: "track" | "album" | "playlist" | "artist";
  id: string;
}

interface EmbedEntity {
  name?: string;
  title?: string;
  artists?: { name: string }[];
  trackList?: { title: string; subtitle?: string }[];
}

const LINK = /^https?:\/\/open\.spotify\.com\/(?:intl-[a-z-]+\/)?(track|album|playlist|artist)\/([A-Za-z0-9]+)/i;

export function spotifyLink(query: string): SpotifyLink | null {
  const match = LINK.exec(query.trim());
  return match ? { kind: match[1]!.toLowerCase() as SpotifyLink["kind"], id: match[2]! } : null;
}

export function parseEmbed(html: string): SpotifyList | null {
  const json = /<script id="__NEXT_DATA__"[^>]*>(.*?)<\/script>/s.exec(html)?.[1];
  const entity: EmbedEntity | undefined = json ? JSON.parse(json)?.props?.pageProps?.state?.data?.entity : undefined;
  if (!entity) return null;
  const name = entity.name ?? entity.title ?? "Spotify";
  const songs = entity.trackList?.length
    ? entity.trackList.map((t) => ({ title: t.title, artist: (t.subtitle ?? "").replace(/\s+/g, " ") }))
    : [{ title: name, artist: (entity.artists ?? []).map((a) => a.name).join(", ") }];
  return { name, songs: songs.filter((s) => s.title) };
}

export async function fetchSpotify(link: SpotifyLink): Promise<SpotifyList | null> {
  const res = await fetch(`https://open.spotify.com/embed/${link.kind}/${link.id}`, {
    headers: { "User-Agent": "Mozilla/5.0", "Accept-Language": "en" },
  });
  return res.ok ? parseEmbed(await res.text()) : null;
}
