import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../styles/nexus-v1.0.0.css", import.meta.url), "utf8");
const canonicalStart = css.lastIndexOf("/* NEXUS Canvas — estados visuais canônicos");
assert.notEqual(canonicalStart, -1, "canonical Canvas state section must exist");
const canonical = css.slice(canonicalStart);

const rules = source => [...source.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
  .map(match => ({ selector: match[1].trim(), body: match[2].trim() }));

test("individual Canvas selection changes only the border, never card fill or text color", () => {
  const selectionRules = rules(canonical).filter(rule =>
    rule.selector.includes(".nexus-component.is-selected") ||
    rule.selector.includes(".nexus-component.is-selection-highlight")
  );
  assert.ok(selectionRules.length > 0);
  for (const rule of selectionRules) {
    if (rule.selector.includes(":not(.is-group-selected-member)")) {
      assert.match(rule.body, /border-color:/);
      assert.doesNotMatch(rule.body, /background(?:-color)?:|(^|\s)color:/);
    }
  }
  assert.match(canonical, /\.nexus-component\.is-group-member\.is-selected\.is-group-selected-member[\s\S]*?background:\s*transparent/);
});

test("group surface keeps its own configured background instead of inheriting global card color", () => {
  const surfaceRule = rules(canonical).find(rule =>
    rule.selector.includes(".nexus-canvas .nexus-group-surface")
  );
  assert.ok(surfaceRule);
  assert.match(surfaceRule.body, /background:\s*var\(--nexus-group-bg/);
  assert.doesNotMatch(surfaceRule.body, /background:\s*var\(--nexus-card-color/);
});

test("group members do not draw internal borders or card fills", () => {
  const memberRule = rules(canonical).find(rule =>
    rule.selector.includes(".nexus-component.is-group-member,") &&
    rule.selector.includes(".nexus-component.is-group-member:hover")
  );
  assert.ok(memberRule);
  assert.match(memberRule.body, /border:\s*0/);
  assert.match(memberRule.body, /background:\s*transparent/);
  assert.match(canonical, /\.nexus-component\.is-group-member \.nexus-component-content[\s\S]*?background:\s*transparent/);
});

test("group resize handles stay hidden until the selected group is hovered", () => {
  assert.match(canonical, /\.nexus-group-resize-handle\[hidden\][\s\S]*?display:\s*none/);
  assert.match(canonical, /\.nexus-group-resize-handle:not\(:hover\)[\s\S]*?opacity:\s*0/);
  assert.match(canonical, /:has\(\.nexus-group-surface\.is-selected:hover\)[\s\S]*?opacity:\s*\.9/);
  assert.match(canonical, /width:\s*6px/);
  assert.match(canonical, /height:\s*6px/);
});

test("connected group corners retain square-corner rules", () => {
  for (const corner of ["tl", "tr", "br", "bl"]) {
    assert.match(canonical, new RegExp("nexus-group-corner-square-" + corner));
  }
  for (const side of ["top", "right", "bottom", "left"]) {
    assert.match(canonical, new RegExp("nexus-group-touching-" + side));
  }
});
