import test from "node:test";
import assert from "node:assert/strict";
import { createNexusCardPackage, parseNexusCardPackage, NEXUS_CARD_FORMAT } from "../scripts/core/library-card-package.js";

test("creates and parses a portable, versioned card envelope", () => {
  const card = createNexusCardPackage({
    id: "card-1", moduleId: "nexus-magic", cardType: "spell",
    name: "Luz Arcana", data: { cost: 2, effects: [{ kind: "light", duration: 3 }] },
    metadata: { tags: ["utility"] }
  });
  assert.equal(card.format, NEXUS_CARD_FORMAT);
  assert.equal(card.version, 1);
  assert.deepEqual(parseNexusCardPackage(JSON.stringify(card)), card);
});

test("rejects invalid namespaces, executable values and prototype keys", () => {
  assert.throws(() => createNexusCardPackage({ id: "x", moduleId: "../bad", cardType: "spell", name: "Bad", data: {} }));
  assert.throws(() => createNexusCardPackage({ id: "x", moduleId: "nexus", cardType: "spell", name: "Bad", data: { action() {} } }), /JSON simples/);
  const unsafe = JSON.parse('{"format":"NEXUS-CARD","version":1,"card":{"id":"x","moduleId":"nexus","cardType":"spell","name":"Bad","data":{"__proto__":{"polluted":true}},"metadata":{}}}');
  assert.throws(() => parseNexusCardPackage(unsafe), /chave proibida/);
});

test("rejects unsupported versions and oversized packages", () => {
  assert.throws(() => parseNexusCardPackage({ format: "NEXUS-CARD", version: 2, card: {} }), /incompatível/);
  assert.throws(() => createNexusCardPackage({
    id: "x", moduleId: "nexus", cardType: "spell", name: "Large",
    data: { text: "x".repeat(5000) }
  }, { maxBytes: 1024 }), /limite de tamanho/);
});
