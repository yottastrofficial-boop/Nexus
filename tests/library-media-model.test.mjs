import test from "node:test";
import assert from "node:assert/strict";
import {
  normalizeSafeLibraryMediaSource,
  getLibraryMediaPreviewModel,
  getLibraryMediaInsertionSource
} from "../scripts/core/library-media-model.js";

const mediaResource = () => ({
  kind: "media",
  reference: { collection: "media" }
});

test("normaliza fontes de mídia locais e HTTP(S) sem aceitar esquemas executáveis", () => {
  assert.equal(normalizeSafeLibraryMediaSource("maps/region.webp"), "maps/region.webp");
  assert.equal(normalizeSafeLibraryMediaSource("/assets/region.webp"), "/assets/region.webp");
  assert.equal(normalizeSafeLibraryMediaSource("https://cdn.example.test/region.webp"), "https://cdn.example.test/region.webp");
  assert.equal(normalizeSafeLibraryMediaSource("javascript:alert(1)"), "");
  assert.equal(normalizeSafeLibraryMediaSource("data:image/png;base64,AAAA"), "");
  assert.equal(normalizeSafeLibraryMediaSource("//cdn.example.test/region.webp"), "");
});

test("rejeita credenciais, travessia de diretório e caminhos codificados", () => {
  assert.equal(normalizeSafeLibraryMediaSource("https://user:pass@example.test/image.png"), "");
  assert.equal(normalizeSafeLibraryMediaSource("../private/image.png"), "");
  assert.equal(normalizeSafeLibraryMediaSource("media/%2e%2e/private.png"), "");
  assert.equal(normalizeSafeLibraryMediaSource("media/%2Fprivate.png"), "");
  assert.equal(normalizeSafeLibraryMediaSource("media\\private.png"), "");
});

test("classifica imagens nativas e mantém SVG ou MIME desconhecido sem prévia de imagem", () => {
  const image = getLibraryMediaPreviewModel(mediaResource(), {
    path: "maps/region.webp",
    mimeType: "image/webp"
  });
  assert.equal(image.mediaType, "image");
  assert.equal(image.source, "maps/region.webp");

  const svg = getLibraryMediaPreviewModel(mediaResource(), {
    path: "maps/region.svg",
    mimeType: "image/svg+xml"
  });
  assert.equal(svg.mediaType, "unsupported");

  const unknown = getLibraryMediaPreviewModel(mediaResource(), {
    path: "maps/region.bin",
    mimeType: "image/x-unknown"
  });
  assert.equal(unknown.mediaType, "unsupported");
});

test("classifica áudio e vídeo sem tratá-los como imagens inseríveis", () => {
  assert.equal(getLibraryMediaPreviewModel(mediaResource(), {
    path: "audio/theme.ogg",
    mimeType: "audio/ogg"
  }).mediaType, "audio");
  assert.equal(getLibraryMediaPreviewModel(mediaResource(), {
    path: "video/scene.webm",
    mimeType: "video/webm"
  }).mediaType, "video");
  assert.equal(getLibraryMediaInsertionSource(mediaResource(), {
    path: "audio/theme.ogg",
    mimeType: "audio/ogg"
  }), "");
});

test("só permite inserir mídia quando a origem resolvida é uma imagem nativa segura", () => {
  assert.equal(getLibraryMediaInsertionSource(mediaResource(), {
    path: "maps/region.webp",
    mimeType: "image/webp"
  }), "maps/region.webp");
  assert.equal(getLibraryMediaInsertionSource(mediaResource(), {
    path: "maps/region.svg",
    mimeType: "image/svg+xml"
  }), "");
  assert.equal(getLibraryMediaInsertionSource(mediaResource(), {
    path: "javascript:alert(1)",
    mimeType: "image/png"
  }), "");
  assert.equal(getLibraryMediaInsertionSource({
    kind: "media",
    reference: { collection: "assets" }
  }, {
    path: "maps/region.webp",
    mimeType: "image/webp"
  }), "");
});
