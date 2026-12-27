import test from "node:test";
import assert from "node:assert/strict";
import { generateSystemUIButtonCode } from "../scripts/core/system-ui-button-code.js";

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
  const result = generateSystemUIButtonCode(profile);
  assert.match(result.html, /&lt;img src=x onerror=&quot;alert(1)&quot;&gt;/);
  assert.doesNotMatch(result.html, /<img/);
  assert.match(result.html, /disabled/);
  assert.match(result.html, /aria-busy="true"/);
  assert.match(result.css, /box-shadow: none/);
  assert.match(result.css, /transition: none/);
});

test("Button code compiles only validated, component-scoped custom CSS", () => {
  const profile = structuredClone(baseProfile);
  profile.systemComponentStyles = {
    button: ':scope { letter-spacing: .02em; } :scope:hover { transform: translateY(-1px); }'
  };
  const result = generateSystemUIButtonCode(profile);
  assert.match(result.css, /\\.nexus-demo-button \\{ letter-spacing: \\.02em; \\}/);
  assert.match(result.css, /\\.nexus-demo-button:hover \\{ transform: translateY\\(-1px\\); \\}/);

  profile.systemComponentStyles.button = ':scope { background: url(https://example.com); }';
  const rejected = generateSystemUIButtonCode(profile);
  assert.doesNotMatch(rejected.css, /url\\(/);
});

test("Button code clamps numeric dimensions and emits valid scoped CSS structure", () => {
  const profile = structuredClone(baseProfile);
  profile.systemComponentOptions.button.borderRadius = 80;
  profile.systemComponentOptions.button.minWidth = 900;
  profile.systemComponentOptions.button.minHeight = 4;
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
