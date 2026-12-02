/**
 * Foundry VTT 14 native Playlist/PlaylistSound controller.
 * Playback is delegated to the document API so it uses Foundry's audio controls.
 */
export function createFoundryAudioAdapter({
  gameRef = globalThis.game,
  resolveUuid = globalThis.fromUuid
} = {}) {
  const resolve = async uuid => {
    const document = await resolveUuid?.(String(uuid ?? ""));
    if (!document) throw new Error("Playlist ou faixa não encontrada.");
    const type = document.documentName;
    if (type === "Playlist") return { playlist: document, sound: null };
    if (type === "PlaylistSound") {
      const playlist = document.parent;
      if (!playlist || playlist.documentName !== "Playlist") throw new Error("A faixa não pertence a uma Playlist do mundo.");
      return { playlist, sound: document };
    }
    throw new TypeError("O UUID não aponta para uma Playlist ou faixa.");
  };
  const assertCanControl = playlist => {
    const user = gameRef?.user;
    if (!user) throw new Error("Usuário do Foundry indisponível.");
    if (typeof playlist.canUserModify === "function" && !playlist.canUserModify(user, "update")) {
      throw new Error("Você não tem permissão para controlar esta Playlist.");
    }
  };
  const play = async uuid => {
    const { playlist, sound } = await resolve(uuid);
    assertCanControl(playlist);
    if (sound) await playlist.playSound(sound);
    else await playlist.playNext();
    return Object.freeze({ playlist, sound, playing: true });
  };
  const stop = async uuid => {
    const { playlist, sound } = await resolve(uuid);
    assertCanControl(playlist);
    if (sound) await playlist.stopSound(sound);
    else await playlist.stopAll();
    return Object.freeze({ playlist, sound, playing: false });
  };
  return Object.freeze({ resolve, play, stop });
}
