import test from "node:test";
import assert from "node:assert/strict";
import { installMiniDom, fire } from "./helpers/mini-dom.mjs";
import { mountLibraryWindow } from "./helpers/library-window-fixture.mjs";
import { settle } from "./helpers/library-explorer-fixture.mjs";

const env = installMiniDom();
test.after(() => env.restore());
const { document } = env;

// Ambiente Foundry mínimo: só o que a janela consulta (diálogos, ids, notificações, backup).
const installFoundry = ({ input = async () => null, confirm = async () => true, backup } = {}) => {
  const notes = [];
  const dialogs = { input: [], confirm: [] };
  let counter = 0;
  const saved = { foundry: globalThis.foundry, ui: globalThis.ui, game: globalThis.game };
  globalThis.foundry = {
    applications: { api: { DialogV2: {
      input: async options => { dialogs.input.push(options); return input(options); },
      confirm: async options => { dialogs.confirm.push(options); return confirm(options); }
    } } },
    utils: { randomID: () => "id" + (++counter) }
  };
  globalThis.ui = { notifications: Object.fromEntries(["info", "warn", "error"].map(kind => [kind, message => notes.push([kind, message])])) };
  globalThis.game = { nexus: { library: { backup } } };
  return { notes, dialogs, restore: () => Object.assign(globalThis, saved) };
};
const folderNames = ui => ui.getPrefs().folders.map(folder => folder.name);
const folderButtons = ui => [...ui.root.querySelectorAll("[data-library-app-folders] [data-library-folder]")];
const ctxMenu = () => document.body.querySelector(".nexus-universal-context-menu");
const ctxItem = pattern => [...(ctxMenu()?.querySelectorAll('[role="menuitem"]') ?? [])].find(entry => pattern.test(entry.textContent));
const tabsOf = ui => [...ui.root.querySelectorAll("[data-library-tab-id]")];
const withEnv = (options, body) => async () => {
  const foundry = installFoundry(options);
  try { await body(foundry); } finally { foundry.restore(); }
};

test("Nova pasta: cria na raiz, persiste, seleciona e atualiza a árvore", withEnv({ input: async () => ({ name: "  Minhas notas  " }) }, async ({ dialogs }) => {
  const ui = await mountLibraryWindow({ document });
  await settle();
  const before = ui.getPrefs().folders.length;
  fire(ui.root.querySelector("[data-library-create-folder]"), "click");
  await settle();
  assert.equal(dialogs.input.length, 1);
  assert.equal(ui.getPrefs().folders.length, before + 1);
  const created = ui.getPrefs().folders.find(folder => folder.name === "Minhas notas");
  assert.ok(created, "o nome é aparado e salvo");
  assert.equal(created.parentId ?? "", "");
  assert.ok(folderButtons(ui).some(button => button.dataset.libraryFolder === created.id), "a árvore mostra a nova pasta");
}));

test("Nova pasta: nome vazio ou diálogo cancelado não altera as preferências", async () => {
  for (const answer of [{ name: "   " }, null, {}]) {
    await withEnv({ input: async () => answer }, async () => {
      const ui = await mountLibraryWindow({ document });
      await settle();
      const saves = ui.saves.length;
      fire(ui.root.querySelector("[data-library-create-folder]"), "click");
      await settle();
      assert.equal(ui.saves.length, saves, "nada foi salvo");
    })();
  }
});

test("Nova pasta dentro da pasta selecionada: vira subpasta e herda a coleção", withEnv({ input: async () => ({ name: "Sub" }) }, async () => {
  const ui = await mountLibraryWindow({ document });
  await settle();
  const parent = ui.getPrefs().folders.find(folder => folder.isDefault);
  fire(folderButtons(ui).find(button => button.dataset.libraryFolder === parent.id), "click");
  await settle();
  fire(ui.root.querySelector("[data-library-create-folder]"), "click");
  await settle();
  const child = ui.getPrefs().folders.find(folder => folder.name === "Sub");
  assert.ok(child);
  assert.equal(child.parentId, parent.id);
  assert.equal(child.collection, parent.collection);
}));

test("menu de contexto da pasta: Excluir pede confirmação; cancelar preserva, confirmar remove e fecha o menu", async () => {
  for (const accepted of [false, true]) {
    await withEnv({ input: async () => ({ name: "Descartável" }), confirm: async () => accepted }, async ({ dialogs }) => {
      const ui = await mountLibraryWindow({ document });
      await settle();
      fire(ui.root.querySelector("[data-library-create-folder]"), "click");
      await settle();
      const id = ui.getPrefs().folders.find(folder => folder.name === "Descartável").id;
      const button = folderButtons(ui).find(item => item.dataset.libraryFolder === id);
      fire(button, "contextmenu", { clientX: 10, clientY: 10 });
      assert.ok(ctxMenu(), "o menu abre");
      const item = ctxItem(/Excluir/);
      assert.ok(item && !item.disabled);
      item.click();
      await settle();
      assert.equal(dialogs.confirm.length, 1);
      assert.equal(folderNames(ui).includes("Descartável"), !accepted);
      assert.equal(ctxMenu(), null, "o menu fecha após a ação");
    })();
  }
});

test("menu de contexto da pasta: Renomear está desabilitado em pasta padrão e renomeia pasta própria", withEnv({ input: async options => /Nova pasta/.test(options.window.title) ? { name: "Original" } : { name: "Renomeada" } }, async () => {
  const ui = await mountLibraryWindow({ document });
  await settle();
  const standard = folderButtons(ui).find(button => ui.getPrefs().folders.find(folder => folder.id === button.dataset.libraryFolder)?.isDefault);
  fire(standard, "contextmenu", { clientX: 5, clientY: 5 });
  assert.ok(ctxItem(/Renomear/).disabled, "pasta padrão não pode ser renomeada");
  fire(ctxMenu(), "keydown", { key: "Escape" });
  assert.equal(ctxMenu(), null);

  fire(ui.root.querySelector("[data-library-create-folder]"), "click");
  await settle();
  const id = ui.getPrefs().folders.find(folder => folder.name === "Original").id;
  fire(folderButtons(ui).find(item => item.dataset.libraryFolder === id), "contextmenu", { clientX: 5, clientY: 5 });
  ctxItem(/Renomear/).click();
  await settle();
  assert.deepEqual(folderNames(ui).filter(name => /Original|Renomeada/.test(name)), ["Renomeada"]);
}));

test("fechar a janela remove o menu de contexto aberto", withEnv({}, async () => {
  const ui = await mountLibraryWindow({ document });
  await settle();
  fire(folderButtons(ui)[0], "contextmenu", { clientX: 5, clientY: 5 });
  assert.ok(ctxMenu());
  await ui.application.close();
  assert.equal(ctxMenu(), null, "nenhum menu órfão");
}));

test("abas: nova aba ativa a nova, trocar restaura o estado de cada aba e sobrevive à renderização", withEnv({}, async () => {
  const ui = await mountLibraryWindow({ document });
  await settle();
  assert.equal(tabsOf(ui).length, 1);
  fire(ui.root.querySelector('[data-library-smart-view="favorites"]'), "click");
  await settle();
  fire(ui.root.querySelector(".nexus-library-tab-add"), "click");
  await settle();
  assert.equal(tabsOf(ui).length, 2);
  const active = () => ui.root.querySelector('.nexus-library-tab-select[aria-selected="true"]');
  assert.equal(active().closest("[data-library-tab-id]"), tabsOf(ui)[1]);
  fire(tabsOf(ui)[0].querySelector(".nexus-library-tab-select"), "click");
  await settle();
  assert.equal(active().closest("[data-library-tab-id]"), tabsOf(ui)[0]);
  assert.ok(ui.root.querySelector('[data-library-smart-view="favorites"]').classList.contains("active"), "a primeira aba lembra Favoritos");
  const again = await ui.render();
  assert.equal(again.querySelectorAll("[data-library-tab-id]").length, 2, "as abas voltam após nova renderização");
}));

test("abas: fechar uma aba ativa a vizinha; fechar a última fecha a janela", withEnv({}, async () => {
  const ui = await mountLibraryWindow({ document });
  await settle();
  fire(ui.root.querySelector(".nexus-library-tab-add"), "click");
  await settle();
  fire(tabsOf(ui)[1].querySelector(".nexus-library-tab-close"), "click");
  await settle();
  assert.equal(tabsOf(ui).length, 1);
  assert.ok(!ui.application.closed);
  fire(tabsOf(ui)[0].querySelector(".nexus-library-tab-close"), "click");
  await settle();
  assert.equal(ui.application.closed, true);
}));

const validBackup = ({ added = { components: 1 } } = {}) => {
  const calls = { prepare: [], commit: [], export: 0 };
  return {
    calls,
    exportCode: () => { calls.export++; return '{"ok":true}'; },
    prepareImport: source => { calls.prepare.push(source); return { report: { added, skipped: { components: 0 } }, warnings: [] }; },
    commitImport: async plan => { calls.commit.push(plan); return { report: plan.report, warnings: ["aviso"] }; }
  };
};
const fakeFile = (text, size = text.length) => ({ size, text: async () => text });
const pickFile = (ui, file) => {
  const input = ui.root.querySelector("[data-library-backup-file]");
  Object.defineProperty(input, "files", { value: [file], configurable: true });
  fire(input, "change");
};

test("importar código: confirmar grava e avisa; cancelar não grava; texto vazio não faz nada", async () => {
  for (const [source, accepted] of [["{}", true], ["{}", false], ["  ", true]]) {
    const backup = validBackup();
    await withEnv({ backup, input: async () => ({ code: source }), confirm: async () => accepted }, async ({ notes }) => {
      const ui = await mountLibraryWindow({ document });
      await settle();
      fire(ui.root.querySelector("[data-library-backup-import-code]"), "click");
      await settle();
      assert.equal(backup.calls.prepare.length, source.trim() ? 1 : 0);
      assert.equal(backup.calls.commit.length, source.trim() && accepted ? 1 : 0);
      if (source.trim() && accepted) assert.ok(notes.some(([kind]) => kind === "info") && notes.some(([kind]) => kind === "warn"));
    })();
  }
});

test("importar arquivo: JSON inválido mostra erro, não grava e limpa o campo de arquivo", async () => {
  const backup = validBackup();
  backup.prepareImport = () => { throw new Error("Backup inválido"); };
  await withEnv({ backup }, async ({ notes }) => {
    const ui = await mountLibraryWindow({ document });
    await settle();
    pickFile(ui, fakeFile("não é json"));
    await settle();
    assert.equal(backup.calls.commit.length, 0);
    assert.ok(notes.some(([kind, message]) => kind === "error" && /Backup inválido/.test(message)));
    assert.equal(ui.root.querySelector("[data-library-backup-file]").value, "", "o campo é limpo para permitir reimportar o mesmo arquivo");
  })();
});

test("importar arquivo: acima de 5 MB é recusado antes de ler; sem serviço mostra erro claro", async () => {
  const backup = validBackup();
  await withEnv({ backup }, async ({ notes }) => {
    const ui = await mountLibraryWindow({ document });
    await settle();
    let read = false;
    pickFile(ui, { size: 6 * 1024 * 1024, text: async () => { read = true; return ""; } });
    await settle();
    assert.equal(read, false);
    assert.ok(notes.some(([kind, message]) => kind === "error" && /5 MB/.test(message)));
  })();
  await withEnv({ backup: undefined }, async ({ notes }) => {
    const ui = await mountLibraryWindow({ document });
    await settle();
    pickFile(ui, fakeFile("{}"));
    await settle();
    assert.ok(notes.some(([kind, message]) => kind === "error" && /serviço de backup/.test(message)));
  })();
});

test("importar arquivo válido: a prévia mostra o que será adicionado e a confirmação grava uma vez", async () => {
  const backup = validBackup({ added: { components: 2, worldFlows: 1 } });
  await withEnv({ backup }, async ({ dialogs }) => {
    const ui = await mountLibraryWindow({ document });
    await settle();
    pickFile(ui, fakeFile("{}"));
    await settle();
    assert.match(dialogs.confirm[0].content, /2 componentes, 1 fluxos do mundo/);
    assert.equal(backup.calls.commit.length, 1);
  })();
});

test("exportar e copiar backup: sem serviço avisam o erro; com serviço, copiar usa a área de transferência", async () => {
  await withEnv({ backup: undefined }, async ({ notes }) => {
    const ui = await mountLibraryWindow({ document });
    await settle();
    fire(ui.root.querySelector("[data-library-backup-export]"), "click");
    fire(ui.root.querySelector("[data-library-backup-copy]"), "click");
    await settle();
    assert.equal(notes.filter(([kind]) => kind === "error").length, 2);
  })();
  const backup = validBackup();
  const savedNavigator = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  const written = [];
  Object.defineProperty(globalThis, "navigator", { value: { clipboard: { writeText: async text => written.push(text) } }, configurable: true });
  try {
    await withEnv({ backup }, async ({ notes }) => {
      const ui = await mountLibraryWindow({ document });
      await settle();
      fire(ui.root.querySelector("[data-library-backup-copy]"), "click");
      await settle();
      assert.deepEqual(written, ['{"ok":true}']);
      assert.ok(notes.some(([kind, message]) => kind === "info" && /copiado/.test(message)));
    })();
  } finally {
    if (savedNavigator) Object.defineProperty(globalThis, "navigator", savedNavigator); else delete globalThis.navigator;
  }
});

test("importar código sem o diálogo do Foundry avisa o erro em vez de falhar em silêncio", withEnv({ backup: validBackup() }, async ({ notes }) => {
  const ui = await mountLibraryWindow({ document });
  await settle();
  globalThis.foundry.applications.api.DialogV2.input = undefined;
  fire(ui.root.querySelector("[data-library-backup-import-code]"), "click");
  await settle();
  assert.ok(notes.some(([kind, message]) => kind === "error" && /diálogo de entrada/.test(message)));
}));

test("exportar backup liga o listener ao signal da renderização (removido ao fechar)", withEnv({ backup: validBackup() }, async () => {
  const ui = await mountLibraryWindow({ document });
  await settle();
  const button = ui.root.querySelector("[data-library-backup-export]");
  const before = button.listenerCount("click");
  assert.ok(before >= 1);
  await ui.application.close();
  assert.ok(button.listenerCount("click") < before, "o listener é removido no fechamento");
}));

// ---- Etapa final: integração (recortar/colar, exclusão com abas, cabeçalho, download) ----
const queueNames = names => async () => ({ name: names.shift() });
const createFolder = async (ui, selectId = null) => {
  if (selectId) fire(folderButtons(ui).find(button => button.dataset.libraryFolder === selectId), "click");
  else fire(ui.root.querySelector('[data-library-smart-view="all"]'), "click"); // volta para a raiz
  await settle();
  fire(ui.root.querySelector("[data-library-create-folder]"), "click");
  await settle();
};
const idOf = (ui, name) => ui.getPrefs().folders.find(folder => folder.name === name)?.id;
const runFolderMenu = async (ui, id, label) => {
  fire(folderButtons(ui).find(button => button.dataset.libraryFolder === id), "contextmenu", { clientX: 4, clientY: 4 });
  const item = [...(ctxMenu()?.querySelectorAll('[role="menuitem"]') ?? [])].find(entry => entry.textContent.trim() === label);
  assert.ok(item, "item de menu: " + label);
  const disabled = item.disabled;
  if (!disabled) item.click();
  await settle();
  return disabled;
};

test("copiar pasta para dentro da própria hierarquia é recusado com mensagem clara e sem alterar dados", withEnv({ input: queueNames(["A", "B"]) }, async ({ notes }) => {
  const ui = await mountLibraryWindow({ document });
  await settle();
  await createFolder(ui);
  await createFolder(ui, idOf(ui, "A"));
  const idA = idOf(ui, "A"), idB = idOf(ui, "B");
  const count = ui.getPrefs().folders.length;
  await runFolderMenu(ui, idA, "Copiar");
  await runFolderMenu(ui, idB, "Colar dentro");
  assert.equal(ui.getPrefs().folders.length, count);
  assert.ok(notes.some(([kind, message]) => kind === "warn" && /própria hierarquia/.test(message)));
}));

test("recortar pasta e colar em uma subpasta dela é recusado; colar em outra pasta move e limpa a área de transferência", withEnv({ input: queueNames(["A", "B", "C"]) }, async ({ notes }) => {
  const ui = await mountLibraryWindow({ document });
  await settle();
  await createFolder(ui);
  await createFolder(ui, idOf(ui, "A"));
  await createFolder(ui);
  const [idA, idB, idC] = ["A", "B", "C"].map(name => idOf(ui, name));
  await runFolderMenu(ui, idA, "Recortar");
  await runFolderMenu(ui, idB, "Colar dentro");
  assert.equal(ui.getPrefs().folders.find(folder => folder.id === idA).parentId ?? "", "");
  assert.ok(notes.some(([kind, message]) => kind === "warn" && /própria hierarquia/.test(message)));
  await runFolderMenu(ui, idC, "Colar dentro");
  assert.equal(ui.getPrefs().folders.find(folder => folder.id === idA).parentId, idC);
  assert.equal(await runFolderMenu(ui, idC, "Colar dentro"), true, "após mover, Colar fica desabilitado");
}));

test("área de transferência com pasta já excluída avisa, é limpa e não deixa Colar travado", withEnv({ input: queueNames(["X", "Y"]) }, async ({ notes }) => {
  const ui = await mountLibraryWindow({ document });
  await settle();
  await createFolder(ui);
  await createFolder(ui);
  const idX = idOf(ui, "X"), idY = idOf(ui, "Y");
  await runFolderMenu(ui, idX, "Copiar");
  await runFolderMenu(ui, idX, "Excluir");
  assert.equal(idOf(ui, "X"), undefined);
  await runFolderMenu(ui, idY, "Colar dentro");
  assert.ok(notes.some(([kind, message]) => kind === "warn" && /não existe mais/.test(message)));
  assert.equal(await runFolderMenu(ui, idY, "Colar dentro"), true, "a área de transferência foi limpa");
}));

test("excluir pasta com subpasta aberta em outra aba limpa a referência dessa aba", withEnv({ input: queueNames(["Pai", "Filha"]) }, async () => {
  const ui = await mountLibraryWindow({ document });
  await settle();
  await createFolder(ui);
  await createFolder(ui, idOf(ui, "Pai"));
  const idPai = idOf(ui, "Pai"), idFilha = idOf(ui, "Filha");
  fire(folderButtons(ui).find(button => button.dataset.libraryFolder === idFilha), "click");
  await settle();
  fire(ui.root.querySelector(".nexus-library-tab-add"), "click");
  await settle();
  fire(tabsOf(ui)[0].querySelector(".nexus-library-tab-select"), "click");
  await settle();
  await runFolderMenu(ui, idPai, "Excluir");
  assert.equal(idOf(ui, "Filha"), undefined);
  for (const tab of ui.application._tabManager.getTabs()) {
    const state = tab.state ?? {};
    assert.notEqual(state.folder, idFilha, "nenhuma aba aponta para a subpasta removida");
    assert.notEqual(state.folder, idPai);
  }
  fire(tabsOf(ui)[1].querySelector(".nexus-library-tab-select"), "click");
  await settle();
  assert.equal(ui.application._state.folder ?? "", "", "ativar a outra aba não mostra pasta inexistente");
}));

test("nova renderização não acumula barras de abas no cabeçalho nativo da janela", withEnv({}, async () => {
  const header = document.createElement("header");
  header.className = "window-header";
  const ui = await mountLibraryWindow({ document, beforeRender: application => { application.window = { header }; } });
  await settle();
  await ui.render();
  await ui.render();
  assert.equal(header.querySelectorAll("[data-library-tabs]").length, 1);
  assert.ok(header.querySelector("[data-library-tabs]").classList.contains("nexus-library-native-tabs"));
}));

test("exportar backup gera um Blob JSON com o código do serviço e libera a URL depois", withEnv({ backup: validBackup() }, async () => {
  const blobs = [], revoked = [], timers = [];
  const saved = { create: URL.createObjectURL, revoke: URL.revokeObjectURL, timeout: globalThis.setTimeout };
  URL.createObjectURL = blob => { blobs.push(blob); return "blob:fake-" + blobs.length; };
  URL.revokeObjectURL = url => revoked.push(url);
  globalThis.setTimeout = (callback, delay) => { timers.push([callback, delay]); return 0; };
  try {
    const ui = await mountLibraryWindow({ document });
    await settle();
    fire(ui.root.querySelector("[data-library-backup-export]"), "click");
    await settle();
    assert.equal(blobs.length, 1);
    assert.match(blobs[0].type, /json/);
    assert.equal(await blobs[0].text(), '{"ok":true}');
    assert.deepEqual(revoked, [], "a URL só é liberada depois do download iniciar");
    for (const [callback] of timers.filter(([, delay]) => delay === 1000)) callback();
    assert.deepEqual(revoked, ["blob:fake-1"]);
  } finally {
    URL.createObjectURL = saved.create; URL.revokeObjectURL = saved.revoke; globalThis.setTimeout = saved.timeout;
  }
}));

test("copiar recursos: item sem referência válida recusa o lote antes de duplicar qualquer outro", withEnv({ input: queueNames(["Destino"]) }, async ({ notes }) => {
  let duplicated = 0;
  const ui = await mountLibraryWindow({
    document,
    registryOverrides: {
      getActions: reference => (reference?.collection ? [{ id: "duplicate" }] : []),
      executeAction: async () => { duplicated++; return { entry: { id: "novo" + duplicated } }; }
    }
  });
  await settle();
  await createFolder(ui);
  const target = idOf(ui, "Destino");
  const good = { resourceKey: "components:c1", providerId: "nexus-library", reference: { providerId: "nexus-library", collection: "components", id: "c1" }, name: "Bom", resource: {}, shortcutId: "" };
  const bad = { resourceKey: "externo:", providerId: "externo", reference: {}, name: "Ruim", resource: {}, shortcutId: "" };
  ui.application._libraryClipboard = { type: "resource", mode: "copy", resources: [good, bad] };
  const before = JSON.stringify(ui.getPrefs());
  await runFolderMenu(ui, target, "Colar dentro");
  assert.equal(duplicated, 0, "nenhuma cópia órfã foi criada");
  assert.equal(JSON.stringify(ui.getPrefs()), before);
  assert.ok(notes.some(([kind, message]) => kind === "warn" && /não permite duplicação/.test(message)));
}));

test("falha interna ao atualizar a Biblioteca após mudar um filtro é avisada, sem rejeição sem tratamento", withEnv({}, async ({ notes }) => {
  const ui = await mountLibraryWindow({ document });
  await settle();
  const unhandled = [];
  const onUnhandled = reason => unhandled.push(reason);
  process.on("unhandledRejection", onUnhandled);
  const originalError = console.error;
  console.error = () => {};
  try {
    ui.application._tabManager.setActiveState = () => { throw new Error("falha interna"); };
    const origin = ui.root.querySelector("[data-library-origin]");
    fire(origin, "change");
    await settle();
    await new Promise(resolve => setTimeout(resolve, 20));
    assert.equal(unhandled.length, 0, "nenhuma rejeição sem tratamento");
    assert.ok(notes.some(([kind, message]) => kind === "error" && /falha interna/.test(message)));
  } finally {
    console.error = originalError;
    process.off("unhandledRejection", onUnhandled);
  }
}));

test("excluir pasta padrão preserva a subpasta do usuário e a aba que a mantém aberta", withEnv({ input: queueNames(["Minha"]) }, async () => {
  const ui = await mountLibraryWindow({ document });
  await settle();
  const system = ui.getPrefs().folders.find(folder => folder.isDefault && folder.name === "Sistema");
  assert.ok(system, "pasta padrão Sistema existe");
  await createFolder(ui, system.id);
  const mine = idOf(ui, "Minha");
  fire(folderButtons(ui).find(button => button.dataset.libraryFolder === mine), "click");
  await settle();
  assert.equal(ui.application._state.folder, mine);
  await runFolderMenu(ui, system.id, "Excluir");
  const after = ui.getPrefs().folders;
  assert.ok(!after.some(folder => folder.id === system.id), "a pasta padrão foi removida");
  const survivor = after.find(folder => folder.id === mine);
  assert.ok(survivor, "a subpasta do usuário continua existindo");
  assert.equal(ui.application._state.folder, mine, "a aba continua na pasta que sobreviveu");
}));
