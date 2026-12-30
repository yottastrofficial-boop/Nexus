// Test helper: renders the REAL Studio preview partial of a component (no browser, mini-Handlebars subset)
// and extracts its element tree, so generated code can be compared with what the preview actually shows.
import { readFileSync } from "node:fs";
import { compileHandlebarsSubset } from "./handlebars-subset.mjs";
import { createDesignStudioApplicationClass } from "../../scripts/apps/design-studio.js";
import { createDefaultDesignProfile, normalizeDesignProfile } from "../../scripts/core/design-profile.js";

const VOID = new Set(["input", "hr", "img", "br", "source"]);
class FakeBase { async _prepareContext() { return {}; } }

export function createStudio(profile) {
  const design = { getProfile: () => profile, saveProfile() {}, canEditScope: () => true, getEffectiveTheme: () => ({ profile }), getPolicy: () => ({}), getTargets: () => [] };
  return createDesignStudioApplicationClass({
    ApplicationV2: FakeBase, HandlebarsApplicationMixin: Base => Base, design,
    renderTemplate: async (path, context) => compileHandlebarsSubset(readFileSync(new URL("../../templates/apps/design-studio/previews/" + path.split("/").at(-1), import.meta.url), "utf8"))(context)
  });
}

/** Renders the preview markup the Studio shows for `id` with the given profile. */
export async function renderPreviewHtml(id, profile = createDefaultDesignProfile()) {
  const Studio = createStudio(profile);
  const app = Object.create(Studio.prototype);
  app._draft = normalizeDesignProfile(profile);
  app._target = "world";
  app._selectedComponentType = id;
  app._selectedCustomization = "palette";
  const context = await Studio.prototype._prepareContext.call(app, {});
  return context.selectedSystemComponentPreview;
}

export function parseAttributes(source) {
  const attributes = {};
  for (const match of source.matchAll(/([^\s=\/]+)(?:="([^"]*)"|='([^']*)'|=([^\s>]+))?/g)) {
    attributes[match[1]] = match[2] ?? match[3] ?? match[4] ?? "";
  }
  return attributes;
}

/** Parses an HTML fragment into { tag, attributes, children, text } nodes (enough for generated NEXUS markup). */
export function parseHtml(html) {
  const root = { tag: "#root", attributes: {}, children: [], text: "" };
  const stack = [root];
  for (const token of html.matchAll(/<!--[\s\S]*?-->|<\/([a-z0-9-]+)\s*>|<([a-z0-9-]+)((?:[^>"']|"[^"]*"|'[^']*')*)>|([^<]+)/gi)) {
    const top = stack.at(-1);
    if (token[1]) { if (stack.length > 1) stack.pop(); }
    else if (token[2]) {
      const raw = token[3].trim();
      const node = { tag: token[2].toLowerCase(), attributes: parseAttributes(raw.replace(/\/$/, "")), children: [], text: "" };
      top.children.push(node);
      if (!VOID.has(node.tag) && !raw.endsWith("/")) stack.push(node);
    } else if (token[4]) top.text += token[4];
  }
  return root.children;
}

export function walk(nodes, visit) {
  for (const node of nodes) { visit(node); walk(node.children, visit); }
}

/** The element carrying data-nexus-system-ui="id" in preview mode, plus its slots by name (first of each). */
export function describePreview(html, id) {
  let rootNode = null;
  walk(parseHtml(html), node => {
    if (!rootNode && node.attributes["data-nexus-system-ui"] === id && node.attributes["data-nexus-system-ui-preview"] === "true") rootNode = node;
  });
  if (!rootNode) return null;
  const slots = [];
  walk(rootNode.children, node => { if (node.attributes["data-nexus-ui-slot"]) slots.push({ slot: node.attributes["data-nexus-ui-slot"], tag: node.tag, attributes: node.attributes, text: node.text.trim() }); });
  return { tag: rootNode.tag, attributes: rootNode.attributes, slots };
}
