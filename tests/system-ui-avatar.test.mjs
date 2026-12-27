import test from "node:test";
import assert from "node:assert/strict";
import { applySystemUIAppearance } from "../scripts/core/system-ui-adapter.js";
import { createDefaultDesignProfile } from "../scripts/core/design-profile.js";
import { setSystemUIOverride } from "../scripts/core/system-ui-resolver.js";

function createAvatarNode() {
  const imageAttributes = new Map();
  const fallbackAttributes = new Map();
  const styleValues = new Map();
  const image = {
    hidden: true,
    alt: "",
    setAttribute(name, value) { imageAttributes.set(name, String(value)); },
    removeAttribute(name) { imageAttributes.delete(name); },
    getAttribute(name) { return imageAttributes.get(name) ?? null; }
  };
  const fallback = {
    hidden: false,
    textContent: "",
    setAttribute(name, value) { fallbackAttributes.set(name, String(value)); },
    getAttribute(name) { return fallbackAttributes.get(name) ?? null; }
  };
  const node = {
    dataset: { nexusSystemUi: "avatar", nexusSystemUiPreview: "true" },
    style: {
      setProperty(name, value) { styleValues.set(name, String(value)); },
      removeProperty(name) { styleValues.delete(name); }
    },
    setAttribute(name, value) { this.attributes ??= new Map(); this.attributes.set(name, String(value)); },
    getAttribute(name) { return this.attributes?.get(name) ?? null; },
    querySelector(selector) {
      if (selector === '[data-nexus-ui-slot="image"]') return image;
      if (selector === '[data-nexus-ui-slot="fallback"]') return fallback;
      return null;
    },
    querySelectorAll() { return []; },
    matches(selector) { return selector === "[data-nexus-system-ui]"; }
  };
  return { node, image, fallback, imageAttributes, styleValues };
}

function renderAvatar(options) {
  const profile = createDefaultDesignProfile();
  profile.systemComponentOptions.avatar = {
    ...profile.systemComponentOptions.avatar,
    ...options
  };
  const target = { level: "component", componentId: "avatar", familyId: "surfaces", variant: null };
  for (const key of ["shape", "size", "color"]) {
    if (options[key] !== undefined) profile.systemUI = setSystemUIOverride(profile.systemUI, target, key, options[key]);
  }
  const parts = createAvatarNode();
  applySystemUIAppearance(parts.node, profile);
  return parts;
}

test("Avatar aplica uma fonte HTTPS segura e oculta o fallback", () => {
  const { node, image, fallback, imageAttributes } = renderAvatar({
    src: "https://cdn.example.test/person.png",
    alt: "Retrato de uma pessoa",
    initials: "AP",
    shape: "rounded",
    size: "large"
  });
  assert.equal(imageAttributes.get("src"), "https://cdn.example.test/person.png");
  assert.equal(image.hidden, false);
  assert.equal(fallback.hidden, true);
  assert.equal(image.alt, "");
  assert.equal(node.getAttribute("role"), "img");
  assert.equal(node.getAttribute("aria-label"), "Retrato de uma pessoa");
  assert.equal(node.dataset.shape, "rounded");
  assert.equal(node.dataset.size, "large");
  assert.equal(node.dataset.state, "image");
});

test("Avatar aceita caminhos relativos locais e rejeita esquemas e hosts inseguros", () => {
  for (const src of ["/systems/nexus/avatar.webp", "systems/nexus/avatar.webp", "./assets/avatar.png"]) {
    const { imageAttributes, image, fallback } = renderAvatar({ src, initials: "NX" });
    assert.equal(imageAttributes.get("src"), src);
    assert.equal(image.hidden, false);
    assert.equal(fallback.hidden, true);
  }
  for (const src of ["javascript:alert(1)", "data:image/png;base64,AAAA", "blob:https://example.test/id", "//evil.example/avatar.png"]) {
    const { imageAttributes, image, fallback, node } = renderAvatar({ src, initials: "NX" });
    assert.equal(imageAttributes.has("src"), false, src);
    assert.equal(image.hidden, true, src);
    assert.equal(fallback.hidden, false, src);
    assert.equal(fallback.textContent, "NX", src);
    assert.equal(node.dataset.state, "fallback", src);
  }
});

test("Avatar usa as iniciais quando não há fonte e não deixa a prévia vazia", () => {
  const { image, fallback, node } = renderAvatar({ src: "", initials: "AB", alt: "Entidade" });
  assert.equal(image.hidden, true);
  assert.equal(fallback.hidden, false);
  assert.equal(fallback.textContent, "AB");
  assert.equal(node.getAttribute("aria-label"), "Entidade");
});
