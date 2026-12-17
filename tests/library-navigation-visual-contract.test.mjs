import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = path => readFileSync(new URL(path, import.meta.url), "utf8");
const navigation = read("../scripts/library/library-navigation-controller.js");
const application = read("../scripts/library/library-application.js");
const actorListeners = read("../scripts/sheets/actor-sheet-listeners.js");
const styles = read("../styles/nexus-universal-library.css");

assert.ok(navigation.includes("getVisibleBreadcrumbIndices") &&
  navigation.includes("new ResizeObserverClass") &&
  navigation.includes("fitCurrentBreadcrumbs"),
  "Breadcrumbs must recompute visibility when their available width changes.");
assert.ok(navigation.includes("nexus-library-breadcrumb-ellipsis") &&
  navigation.includes("Acessar níveis intermediários"),
  "The collapsed path must expose an accessible route into hidden ancestors.");
assert.ok(navigation.includes("dispose()") &&
  application.includes("this._libraryNavigationController?.dispose?.()"),
  "The breadcrumb observer must be disconnected when its application controller is replaced or closed.");
assert.match(styles, /nexus-library-breadcrumb-ellipsis[\s\S]*?flex: 0 0 24px/);
assert.match(styles, /html\\.nexus-design-system \\.nexus-library-application \\.nexus-library-breadcrumbs \\{[^}]*overflow-x: hidden/);
assert.ok(actorListeners.includes("getLibraryDropPreviewGeometry") &&
  actorListeners.includes("getLibraryDropPosition") &&
  actorListeners.includes("has-thumbnail") &&
  actorListeners.includes('image.addEventListener("error"'),
  "The Canvas preview and insertion must share resource dimensions, bounded placement and thumbnail fallback.");
assert.match(styles, /nexus-canvas \.nexus-library-drop-preview[\s\S]*?box-sizing: border-box[\s\S]*?max-width: 100%/);
assert.match(styles, /nexus-canvas \.nexus-library-drop-preview img[\s\S]*?object-fit: contain/);

console.log("NEXUS adaptive navigation and Canvas drop visual contract: OK");
