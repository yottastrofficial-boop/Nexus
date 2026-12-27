import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { generateSystemUIButtonCode } from "../scripts/core/system-ui-button-code.js";
import { validateSystemUIComponentCss } from "../scripts/core/system-ui-custom-css.js";

const baseProfile = {
  systemComponentOptions: {
    button: {
      variant: "contained",
      size: "medium",
      color: "primary",
      customColor: "#456789",
      borderRadius: 8,
      minWidth: 0,
      minHeight: 34,
      fullWidth: false,
      disableElevation: false,
      disableRipple: false,
      disabled: false,
      loading: false,
      startIcon: "",
      endIcon: ""
    }
  },
  systemUI: {
    families: { actions: { color: "success", minWidth: 96 } },
    components: {
      button: {
        props: { color: "warning" },
        variants: { contained: { props: { borderRadius: 3, minHeight: 48 } } }
      }
    }
  }
};

test("Button code uses the same variant/component/family resolver precedence", () => {
  const result = generateSystemUIButtonCode(baseProfile);
  assert.equal(result.options.color, "warning");
  assert.equal(result.options.borderRadius, 3);
  assert.equal(result.options.minWidth, 96);
  assert.equal(result.options.minHeight, 48);
  assert.match(result.html, /data-variant="contained"/);
  assert.match(result.html, /data-color="warning"/);
  assert.match(result.css, /border-radius: 3px/);
  assert.match(result.css, /min-width: 96px/);
  assert.match(result.css, /min-height: 48px/);
  assert.match(result.css, /var\(--nexus-state-warning/);
});

test("Button code escapes icon content and includes accessible disabled/loading state", () => {
  const profile = structuredClone(baseProfile);
  profile.systemComponentOptions.button.startIcon = '<img src=x onerror="alert(1)">';
  profile.systemComponentOptions.button.loading = true;
  profile.systemComponentOptions.button.disableElevation = true;
  profile.systemComponentOptions.button.disableRipple = true;
  profile.systemUI.components.button.props.disableElevation = true;
  profile.systemUI.components.button.props.disableRipple = true;
  const result = generateSystemUIButtonCode(profile);
  assert.match(result.html, /&lt;img src=x onerror=&quot;alert\(1\)&quot;&gt;/);
  assert.doesNotMatch(result.html, /<img/);
  assert.match(result.html, /disabled/);
  assert.match(result.html, /aria-busy="true"/);
  assert.match(result.html, /data-state="loading"/);
  assert.match(result.css, /box-shadow: none/);
  assert.match(result.css, /transition: filter 140ms ease, transform 140ms ease/);
});

test("Button code compiles only validated, component-scoped custom CSS", () => {
  const profile = structuredClone(baseProfile);
  profile.systemComponentStyles = {
    button: ':scope { letter-spacing: .02em; } :scope:hover { opacity: .9; }'
  };
  const validation = validateSystemUIComponentCss("button", profile.systemComponentStyles.button);
  assert.equal(validation.valid, true, validation.error);
  const result = generateSystemUIButtonCode(profile);
  assert.match(result.css, /\.nexus-demo-button \{ letter-spacing: \.02em; \}/);
  assert.match(result.css, /\.nexus-demo-button:hover \{ opacity: \.9; \}/);

  profile.systemComponentStyles.button = ':scope { background: url(https://example.com); }';
  const rejected = generateSystemUIButtonCode(profile);
  assert.doesNotMatch(rejected.css, /url\(/);
});

test("Button code respects schema-bounded resolved dimensions and emits valid scoped CSS", () => {
  const profile = structuredClone(baseProfile);
  profile.systemComponentOptions.button.borderRadius = 80;
  profile.systemComponentOptions.button.minWidth = 900;
  profile.systemComponentOptions.button.minHeight = 4;
  profile.systemUI.components.button.props.borderRadius = 32;
  profile.systemUI.components.button.props.minWidth = 600;
  profile.systemUI.components.button.props.minHeight = 24;
  profile.systemUI.components.button.props.fullWidth = true;
  profile.systemUI = { families: {}, components: {} };
  profile.systemComponentOptions.button.fullWidth = true;
  const result = generateSystemUIButtonCode(profile);
  assert.match(result.css, /border-radius: 32px/);
  assert.match(result.css, /min-width: 600px/);
  assert.match(result.css, /min-height: 24px/);
  assert.match(result.css, /width: 100%/);
  assert.equal((result.css.match(/\{/g) ?? []).length, (result.css.match(/\}/g) ?? []).length);
  assert.doesNotMatch(result.html + result.css, /undefined|null/);
});
console.log("NEXUS E3 Button code generator: OK");

test("Studio exposes the HTML/CSS panel and copy actions only for Button", () => {
  const template = readFileSync(new URL("../templates/apps/design-studio.hbs", import.meta.url), "utf8");
  const preview = readFileSync(new URL("../templates/apps/design-studio/previews/actions.hbs", import.meta.url), "utf8");
  const script = readFileSync(new URL("../scripts/apps/design-studio.js", import.meta.url), "utf8");
  const styles = readFileSync(new URL("../styles/nexus-actor-sheet-quality.css", import.meta.url), "utf8");

  assert.match(preview, /\{\{#if \(eq selectedSystemComponent\.id "button"\)\}\}[\s\S]*?data-design-button-code="html"[\s\S]*?data-design-button-code="css"[\s\S]*?\{\{\/if\}\}/);
  assert.match(preview, /data-design-copy="html"/);
  assert.match(preview, /data-design-copy="css"/);
  assert.match(preview, /nexus-design-button-demo-card/);
  assert.match(preview, /data-nexus-system-ui-preview="true"/);
  assert.match(preview, /data-nexus-system-ui-static="true"/);
  assert.match(script, /generateSystemUIButtonCode\(this\._draft\)/);
  assert.match(script, /navigator\?\.clipboard\?\.writeText/);
  assert.match(script, /_refreshButtonCode\(\)/);
  assert.match(styles, /E3 — Button demonstration card and generated implementation snippet/);
});
