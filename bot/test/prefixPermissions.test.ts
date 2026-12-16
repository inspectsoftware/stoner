import { PermissionFlagsBits, PermissionsBitField, type Message } from "discord.js";
import { beforeEach, describe, expect, it, vi } from "vitest";

const saveGuildSettings = vi.hoisted(() => vi.fn(async () => ({ votePercent: 50 })));
vi.mock("../src/client.js", () => ({ client: { on: vi.fn() }, lavalink: { on: vi.fn(), getPlayer: () => undefined } }));
vi.mock("../src/db/index.js", () => ({ db: {}, redis: {}, getGuildSettings: vi.fn(), saveGuildSettings }));

const { handlePrefix } = await import("../src/prefix/message.js");

async function send(content: string, permissions: bigint) {
  const reply = vi.fn(async (_body: { content: string }) => ({}));
  await handlePrefix({
    content,
    reply,
    author: { bot: false, id: "1" },
    inGuild: () => true,
    guildId: "1",
    guild: {},
    channel: {},
    member: { permissions: new PermissionsBitField(permissions), voice: {} },
  } as unknown as Message);
  return reply.mock.lastCall?.[0].content;
}

describe("prefix command permissions", () => {
  beforeEach(() => saveGuildSettings.mockClear());

  it.each([".s settings dj-role", ".s settings voteskip on", ".s SETTINGS dj-role", ".s 247 off"])("refuses %s without Manage Server", async (content) => {
    expect(await send(content, PermissionFlagsBits.SendMessages)).toContain("You don't have permission");
    expect(saveGuildSettings).not.toHaveBeenCalled();
  });

  it.each([PermissionFlagsBits.ManageGuild, PermissionFlagsBits.Administrator])("allows managers and admins", async (permission) => {
    await send(".s settings dj-role", permission);
    await send(".s 247 off", permission);
    expect(saveGuildSettings).toHaveBeenCalledTimes(2);
  });

  it("leaves other commands open to everyone", async () => {
    expect(await send(".s leave", 0n)).toBe("I'm not in a voice channel.");
  });
});
