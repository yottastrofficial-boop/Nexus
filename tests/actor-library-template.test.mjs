import test from "node:test";
import assert from "node:assert/strict";
import { serializeActorPropertyWrite } from "../scripts/core/actor-property-writes.js";
import {
  buildActorFromLibraryTemplate,
  planActorLibraryTemplateUpdate,
  createActorFromLibraryTemplate,
  applyActorLibraryTemplateUpdate
} from "../scripts/core/actor-library-template.js";

function createTemplate() {
  return {
    documentName: "Actor",
    uuid: "Compendium.world.nexus-library-actors.Actor.template",
    flags: { nexus: { libraryResource: { definitionId: "actor-model-1", definitionVersion: 3 } } },
    toObject: () => ({
      _id: "template",
      name: "Sentinela",
      img: "icons/sentinel.webp",
      type: "npc",
      system: {
        details: { biography: "Guarda da cidade", alignment: "Leal" },
        attributes: { strength: 10 },
        resources: { pv: { value: 20, max: 20 } }
      },
      items: [{ _id: "embedded-item-1", name: "Espada", type: "weapon" }]
    })
  };
}

test("criar personagem a partir do modelo gera dados novos e registra proveniência", () => {
  const data = buildActorFromLibraryTemplate(createTemplate(), { name: "Sentinela do Norte" });
  assert.equal(data.name, "Sentinela do Norte");
  assert.equal(data._id, undefined);
  assert.equal(data.items[0]._id, undefined);
  assert.equal(data.flags.nexus.libraryTemplate.definitionId, "actor-model-1");
  assert.equal(data.flags.nexus.libraryTemplate.definitionVersion, 3);
  assert.equal(data.flags.nexus.libraryTemplate.originUuid, "Compendium.world.nexus-library-actors.Actor.template");
  assert.equal(data.system.resources.pv.value, 20);
});

test("criação real exige permissão de Mestre e usa Actor.create", async () => {
  const template = createTemplate();
  let createdData;
  const ActorClass = { create: async data => { createdData = data; return { id: "new-actor", ...data }; } };
  await assert.rejects(createActorFromLibraryTemplate(template, { ActorClass, user: { isGM: false } }), /permissão de Mestre/);
  const actor = await createActorFromLibraryTemplate(template, { ActorClass, user: { isGM: true } });
  assert.equal(actor.id, "new-actor");
  assert.equal(createdData.flags.nexus.libraryTemplate.definitionId, "actor-model-1");
});

test("atualização seletiva não sobrescreve atributos, PV nem alterações locais", () => {
  const template = createTemplate();
  const actor = {
    flags: { nexus: { libraryTemplate: {
      definitionId: "actor-model-1",
      definitionVersion: 2,
      baseline: { system: { details: { biography: "Biografia anterior" } } }
    } } },
    toObject: () => ({
      name: "Sentinela personalizado",
      system: {
        details: { biography: "Minha biografia", alignment: "Neutro" },
        attributes: { strength: 15 },
        resources: { pv: { value: 8, max: 30 } }
      }
    })
  };
  const plan = planActorLibraryTemplateUpdate(template, actor, {
    selectedPaths: ["system.details.biography", "system.attributes.strength", "system.resources.pv"]
  });
  assert.deepEqual(plan.updated, []);
  assert.equal(plan.conflicts.length, 3);
  assert.equal(plan.patch["flags.nexus.libraryTemplate.definitionVersion"], 3);
  assert.equal(plan.patch.system, undefined);
});

test("atualização aceita campos descritivos selecionados e mantém campos mecânicos intactos", async () => {
  const template = createTemplate();
  const updates = [];
  const actor = {
    flags: { nexus: { libraryTemplate: {
      definitionId: "actor-model-1",
      definitionVersion: 2,
      baseline: { system: { details: { biography: "Guarda antigo" } } }
    } } },
    toObject: () => ({
      system: {
        details: { biography: "Guarda antigo", alignment: "Neutro" },
        attributes: { strength: 15 },
        resources: { pv: { value: 8, max: 30 } }
      }
    }),
    update: async patch => { updates.push(patch); }
  };
  const plan = await applyActorLibraryTemplateUpdate(template, actor, {
    selectedPaths: ["system.details.biography"]
  });
  assert.deepEqual(plan.updated, ["system.details.biography"]);
  assert.equal(updates[0].system.details.biography, "Guarda da cidade");
  assert.equal(updates[0]["flags.nexus.libraryTemplate.definitionVersion"], 3);
  assert.equal(updates[0].system.attributes, undefined);
  assert.equal(updates[0].system.resources, undefined);
});

test("sincronização de Modelo Base aguarda a fila do Actor e calcula o plano com o snapshot atualizado", async () => {
  const template = createTemplate();
  const updates = [];
  const actorData = {
    system: { details: { biography: "Guarda antigo", alignment: "Neutro" } }
  };
  const actor = {
    flags: { nexus: { libraryTemplate: {
      definitionId: "actor-model-1",
      definitionVersion: 2,
      baseline: { system: { details: { biography: "Guarda antigo" } } }
    } } },
    toObject: () => structuredClone(actorData),
    update: async patch => { updates.push(patch); }
  };
  let releaseQueuedWrite;
  const queuedWrite = serializeActorPropertyWrite(actor, async () => {
    await new Promise(resolve => { releaseQueuedWrite = resolve; });
    actorData.system.details.biography = "Edição mais recente na ficha";
  });
  while (!releaseQueuedWrite) await Promise.resolve();
  const sync = applyActorLibraryTemplateUpdate(template, actor, {
    selectedPaths: ["system.details.biography"]
  });
  await Promise.resolve();
  assert.equal(updates.length, 0, "a sincronização não deve ultrapassar uma gravação anterior");
  releaseQueuedWrite();
  await queuedWrite;
  const plan = await sync;
  assert.deepEqual(plan.updated, [], "o plano deve reconhecer a edição local concluída antes da sincronização");
  assert.equal(plan.conflicts.length, 1);
  assert.equal(updates[0]["flags.nexus.libraryTemplate.definitionVersion"], 3);
  assert.equal(updates[0].system, undefined, "o campo personalizado não deve ser sobrescrito");
});
