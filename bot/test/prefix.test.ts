import { describe, expect, it } from "vitest";
import { ArgError, bind, tokenize, type CommandShape } from "../src/prefix/args.js";

const play: CommandShape = {
  name: "play",
  options: [
    { name: "query", type: 3, required: true },
    { name: "source", type: 3, choices: [{ name: "YouTube Music", value: "YouTube Music" }, { name: "Deezer", value: "Deezer" }] },
  ],
};
const volume: CommandShape = { name: "volume", options: [{ name: "percent", type: 4, required: true, min_value: 0, max_value: 150 }] };
const playlist: CommandShape = {
  name: "playlist",
  options: [
    { name: "add", type: 1, options: [{ name: "name", type: 3, required: true }, { name: "song", type: 3 }, { name: "scope", type: 3, choices: [{ name: "mine", value: "mine" }, { name: "server", value: "server" }] }] },
    { name: "remove", type: 1, options: [{ name: "name", type: 3, required: true }, { name: "position", type: 4, required: true }] },
  ],
};
const radio: CommandShape = {
  name: "radio",
  options: [{ name: "fav", type: 2, options: [{ name: "add", type: 1, options: [{ name: "kind", type: 3, required: true, choices: [{ name: "artist", value: "artist" }] }, { name: "name", type: 3, required: true }] }] }],
};

const values = (b: ReturnType<typeof bind>) => Object.fromEntries(b.values);

describe("tokenize", () => {
  it("keeps quoted text and named quoted values together", () => {
    expect(tokenize(` play "two words" source:"YouTube Music" x`)).toEqual(["play", "two words", "source:YouTube Music", "x"]);
  });
});

describe("bind", () => {
  it("takes the rest of the line for a free-text option", () => {
    expect(values(bind(".s", play, tokenize("daft punk get lucky")))).toEqual({ query: "daft punk get lucky" });
    expect(values(bind(".s", play, tokenize("https://open.spotify.com/track/abc?si=1")))).toEqual({ query: "https://open.spotify.com/track/abc?si=1" });
  });

  it("reads named options anywhere, matching choices loosely", () => {
    expect(values(bind(".s", play, tokenize("get lucky source:youtubemusic")))).toEqual({ query: "get lucky", source: "YouTube Music" });
  });

  it("parses numbers and enforces limits", () => {
    expect(values(bind(".s", volume, ["80"]))).toEqual({ percent: 80 });
    expect(() => bind(".s", volume, ["500"])).toThrow(ArgError);
    expect(() => bind(".s", volume, ["loud"])).toThrow(/isn't a valid `percent`/);
    expect(() => bind(".s", volume, [])).toThrow(/Missing `percent`/);
  });

  it("walks subcommands and leaves room for later required options", () => {
    const remove = bind(".s", playlist, tokenize("remove road trip 3"));
    expect(remove.sub).toBe("remove");
    expect(values(remove)).toEqual({ name: "road trip", position: 3 });
    expect(values(bind(".s", playlist, tokenize("add chill https://x.y/z server")))).toEqual({ name: "chill", song: "https://x.y/z", scope: "server" });
  });

  it("walks subcommand groups", () => {
    const b = bind(".s", radio, tokenize("fav add artist Daft Punk"));
    expect([b.group, b.sub, values(b)]).toEqual(["fav", "add", { kind: "artist", name: "Daft Punk" }]);
  });

  it("lists subcommands when none is given", () => {
    expect(() => bind(".s", playlist, [])).toThrow(/`.s playlist add`, `.s playlist remove`/);
  });
});
