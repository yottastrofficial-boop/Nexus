import test from "node:test";
import assert from "node:assert/strict";
import { createUniversalCardModel, normalizeUniversalCard, normalizeUniversalCardReference } from "../scripts/core/universal-card-model.js";

test("creates one generic card model for different content families", () => {
  const actor = createUniversalCardModel({
    kind:"document",type:"actors",name:"Personagem",origin:"world",
    reference:{providerId:"foundry-documents",uuid:"Actor.abc123",documentName:"Actor"},
    tags:["actor","npc"],capabilities:["resolve","open"]
  });
  const audio = createUniversalCardModel({
    kind:"media",type:"audio",name:"Ambiente",origin:"personal",
    reference:{providerId:"nexus-library",id:"media-1",collection:"media"},
    thumbnail:"worlds/demo/audio-cover.webp",mediaSource:"worlds/demo/ambience.ogg",mediaType:"audio",capabilities:["play","preview"]
  });
  assert.equal(actor.reference.providerId,"foundry-documents");
  assert.equal(actor.reference.id,"Actor.abc123");
  assert.equal(actor.icon,"fa-solid fa-user");
  assert.equal(audio.reference.collection,"media");
  const builtin = normalizeUniversalCardReference({ providerId:"nexus-library", id:"asset-1", builtin:"asset", key:"asset-1" });
  assert.equal(builtin.builtin,"asset");
  assert.equal(builtin.key,"asset-1");
  assert.equal(audio.icon,"fa-solid fa-photo-film");
  assert.equal(audio.capabilities.includes("play"),true);
  assert.equal(audio.mediaType,"audio");
  assert.equal(audio.mediaSource,"worlds/demo/ambience.ogg");
});

test("normalizes unsafe fields and executable URLs", () => {
  const card=normalizeUniversalCard({
    reference:{providerId:"foundry-documents",uuid:"Scene.abc"},
    thumbnail:"javascript:alert(1)",mediaSource:"javascript:alert(1)",mediaType:"audio",icon:"fa-solid fa-user",
    tags:["safe","__proto__","safe","x".repeat(80)],
    capabilities:["open","execute","play"]
  });
  assert.ok(card);
  assert.equal(card.thumbnail,"");
  assert.equal(card.mediaSource,"");
  assert.equal(card.icon,"fa-solid fa-user");
  assert.deepEqual(card.capabilities,["open","play"]);
  assert.equal(card.tags.includes("__proto__"),true);
  assert.equal(normalizeUniversalCardReference({providerId:"bad id",id:"x"}),null);
  assert.equal(normalizeUniversalCardReference({providerId:"foundry-documents",id:""}),null);
});

test("rejects references without a stable provider identity", () => {
  assert.throws(()=>createUniversalCardModel({name:"Sem origem"}),/referência estável/i);
  assert.equal(normalizeUniversalCard({reference:{providerId:"nexus-library"}}),null);
});
