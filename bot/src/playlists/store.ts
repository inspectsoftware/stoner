import { and, asc, count, eq, gt, sql } from "drizzle-orm";
import type { Track } from "lavalink-client";
import { db } from "../db/index.js";
import { playlists, playlistTracks } from "../db/schema.js";
import { UserError } from "../player/guard.js";

export type OwnerType = (typeof playlists.$inferSelect)["ownerType"];
export type Playlist = typeof playlists.$inferSelect;
export type PlaylistTrack = typeof playlistTracks.$inferSelect;

export const MAX_PLAYLISTS = 25;
export const MAX_TRACKS = 500;

const ownedBy = (ownerType: OwnerType, ownerId: string) =>
  and(eq(playlists.ownerType, ownerType), eq(playlists.ownerId, ownerId));

export async function findPlaylist(ownerType: OwnerType, ownerId: string, name: string): Promise<Playlist> {
  const [row] = await db
    .select()
    .from(playlists)
    .where(and(ownedBy(ownerType, ownerId), sql`lower(${playlists.name}) = lower(${name.trim()})`));
  if (!row) throw new UserError(`No playlist called **${name}**.`);
  return row;
}

export async function listPlaylists(ownerType: OwnerType, ownerId: string) {
  return db
    .select({ id: playlists.id, name: playlists.name, tracks: count(playlistTracks.id) })
    .from(playlists)
    .leftJoin(playlistTracks, eq(playlistTracks.playlistId, playlists.id))
    .where(ownedBy(ownerType, ownerId))
    .groupBy(playlists.id)
    .orderBy(asc(playlists.name));
}

export async function createPlaylist(ownerType: OwnerType, ownerId: string, name: string, createdBy: string) {
  const existing = await listPlaylists(ownerType, ownerId);
  if (existing.some((p) => p.name.toLowerCase() === name.trim().toLowerCase())) {
    throw new UserError(`A playlist called **${name}** already exists.`);
  }
  if (existing.length >= MAX_PLAYLISTS) throw new UserError(`You can have at most ${MAX_PLAYLISTS} playlists here.`);
  const [row] = await db.insert(playlists).values({ ownerType, ownerId, name: name.trim(), createdBy }).returning();
  return row!;
}

export async function deletePlaylist(id: number) {
  await db.delete(playlists).where(eq(playlists.id, id));
}

export async function getTracks(playlistId: number): Promise<PlaylistTrack[]> {
  return db.select().from(playlistTracks).where(eq(playlistTracks.playlistId, playlistId)).orderBy(asc(playlistTracks.position));
}

export async function addTracks(playlistId: number, tracks: readonly Track[]): Promise<number> {
  return db.transaction(async (tx) => {
    const [{ total } = { total: 0 }] = await tx
      .select({ total: count() })
      .from(playlistTracks)
      .where(eq(playlistTracks.playlistId, playlistId));
    const room = MAX_TRACKS - total;
    if (room <= 0) throw new UserError(`Playlists hold at most ${MAX_TRACKS} tracks.`);
    const rows = tracks.slice(0, room).map((t, n) => ({
      playlistId,
      position: total + n + 1,
      encoded: t.encoded ?? null,
      title: t.info.title,
      author: t.info.author,
      uri: t.info.uri || null,
      durationMs: t.info.duration,
    }));
    if (rows.length) await tx.insert(playlistTracks).values(rows);
    return rows.length;
  });
}

export async function removeTrack(playlistId: number, position: number): Promise<PlaylistTrack> {
  return db.transaction(async (tx) => {
    const [removed] = await tx
      .delete(playlistTracks)
      .where(and(eq(playlistTracks.playlistId, playlistId), eq(playlistTracks.position, position)))
      .returning();
    if (!removed) throw new UserError("No track at that position.");
    await tx
      .update(playlistTracks)
      .set({ position: sql`${playlistTracks.position} - 1` })
      .where(and(eq(playlistTracks.playlistId, playlistId), gt(playlistTracks.position, position)));
    return removed;
  });
}
