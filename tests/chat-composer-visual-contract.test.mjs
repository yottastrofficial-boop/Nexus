import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../styles/nexus-v1.0.0.css", import.meta.url), "utf8");
const start = css.indexOf("/* NEXUS Chat Composer — compact extension integrated with the native chat form. */");
const end = css.indexOf("/* Live Library references in native chat */", start);
assert.notEqual(start, -1, "The chat composer visual contract must exist.");
assert.notEqual(end, -1, "The chat composer contract must have a stable boundary.");
const composer = css.slice(start, end);

test("chat composer is integrated into the native chat flow instead of rendered as a nested card", () => {
  const outer = composer.match(/\.nexus-chat-composer\s*\{([^}]*)\}/)?.[1] ?? "";
  assert.match(outer, /border-top:\s*1px solid/);
  assert.match(outer, /border:\s*0/);
  assert.match(outer, /border-radius:\s*0/);
  assert.match(outer, /background:\s*transparent/);
  assert.doesNotMatch(outer, /box-shadow|background:\s*(?:#|rgb|color-mix)/);
});

test("chat composer keeps the drop target recognizable without boxing every queued resource", () => {
  assert.match(composer, /\.nexus-chat-composer-drop\s*\{[^}]*border:\s*1px dashed/s);
  const row = composer.match(/\.nexus-chat-composer-queue li\s*\{([^}]*)\}/)?.[1] ?? "";
  assert.match(row, /border:\s*0/);
  assert.match(row, /border-bottom:\s*1px solid/);
  assert.doesNotMatch(row, /border-radius|background:\s*(?:#|rgb|color-mix)/);
});

test("chat composer retains visible keyboard focus and clear send states", () => {
  assert.match(composer, /:focus-visible/);
  assert.match(composer, /data-state="error"/);
  assert.match(composer, /data-state="success"/);
  assert.match(composer, /button:disabled/);
});

test("chat history uses a flat reading flow instead of nested message cards", () => {
  const messages = css.match(/\/\* Chat history follows[\s\S]*?html\.nexus-design-system #chat-log \.message-content\s*\{[^}]*\}/)?.[0] ?? "";
  assert.ok(messages, "The chat history surface contract must exist.");
  const message = messages.match(/#chat-log \.chat-message,[\s\S]*?#chat-log \.message\s*\{([^}]*)\}/)?.[1] ?? "";
  const header = messages.match(/#chat-log :is\(\.message-header, \.message-sender, \.message-metadata\)\s*\{([^}]*)\}/)?.[1] ?? "";
  const body = messages.match(/#chat-log \.message-content\s*\{([^}]*)\}/)?.[1] ?? "";
  assert.match(message, /border:\s*0/);
  assert.match(message, /border-bottom:\s*1px solid/);
  assert.match(message, /background:\s*transparent/);
  assert.match(message, /box-shadow:\s*none/);
  assert.match(header, /background:\s*transparent/);
  assert.match(body, /background:\s*transparent/);
  assert.doesNotMatch(body, /border-radius|box-shadow/);
});
