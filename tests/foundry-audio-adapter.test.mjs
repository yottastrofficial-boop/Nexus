import test from "node:test";
import assert from "node:assert/strict";
import { createFoundryAudioAdapter } from "../scripts/core/foundry-audio-adapter.js";

test("uses native Playlist methods for Playlist and PlaylistSound playback", async () => {
  const calls = [];
  const playlist = {
    documentName: "Playlist",
    canUserModify: () => true,
    playNext: async () => calls.push("playNext"),
    playSound: async sound => calls.push("playSound:" + sound.id),
    stopAll: async () => calls.push("stopAll"),
    stopSound: async sound => calls.push("stopSound:" + sound.id)
  };
  const sound = { documentName: "PlaylistSound", id: "track1", parent: playlist };
  const adapter = createFoundryAudioAdapter({
    gameRef: { user: { id: "u1" } },
    resolveUuid: async uuid => uuid === "Playlist.p1" ? playlist : sound
  });
  await adapter.play("Playlist.p1");
  await adapter.play("Playlist.p1.PlaylistSound.track1");
  await adapter.stop("Playlist.p1.PlaylistSound.track1");
  await adapter.stop("Playlist.p1");
  assert.deepEqual(calls, ["playNext", "playSound:track1", "stopSound:track1", "stopAll"]);
});

test("refuses playback without permission or for unsupported documents", async () => {
  const playlist = {
    documentName: "Playlist",
    canUserModify: () => false,
    playNext: async () => {}
  };
  const adapter = createFoundryAudioAdapter({
    gameRef: { user: {} },
    resolveUuid: async uuid => uuid === "Playlist.nope" ? playlist : ({ documentName: "Actor" })
  });
  await assert.rejects(adapter.play("Playlist.nope"), /permissão/);
  await assert.rejects(adapter.play("Actor.a"), /Playlist ou faixa/);
});
