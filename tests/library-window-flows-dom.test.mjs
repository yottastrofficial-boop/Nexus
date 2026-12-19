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
