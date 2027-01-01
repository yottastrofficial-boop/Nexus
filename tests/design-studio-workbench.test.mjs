import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createDesignStudioApplicationClass } from "../scripts/apps/design-studio.js";
import { createDefaultDesignProfile, normalizeDesignProfile } from "../scripts/core/design-profile.js";
import { createEmptySystemUI, setSystemUIOverride, resolveSystemUIProp } from "../scripts/core/system-ui-resolver.js";
import { SYSTEM_UI_CASCADE_COMPONENT_IDS, getSystemUIComponent } from "../scripts/core/system-ui-components.js";
import { compileHandlebarsSubset } from "./helpers/handlebars-subset.mjs";

const template = readFileSync(new URL("../templates/apps/design-studio.hbs", import.meta.url), "utf8");
const actionsPartial = readFileSync(new URL("../templates/apps/design-studio/previews/actions.hbs", import.meta.url), "utf8");

class FakeBase { async _prepareContext() { return {}; } async _onRender() {} }

// renderTemplate fake: renderiza o partial real na prévia e devolve um marcador para os painéis extras,
// para provar que a segunda passada (previewPanels) só acontece quando há painéis.
function createStudio(profile, calls) {
  const design = {
    getProfile: () => profile, saveProfile: async () => {}, canEditScope: () => true,
    preview: () => {}, clearPreview: () => {}, getEffectiveTheme: () => ({ profile }), getPolicy: () => ({}), getTargets: () => []
  };
  return createDesignStudioApplicationClass({
    ApplicationV2: FakeBase, HandlebarsApplicationMixin: Base => Base, design,
    // Primeira passada: o partial REAL (o código exportado parte dessa estrutura). Segunda: marcador dos painéis.
    renderTemplate: async (path, ctx) => {
      calls.push(Boolean(ctx.previewPanels));
      if (ctx.previewPanels) return "<i>panels</i>";
      return compileHandlebarsSubset(readFileSync(new URL("../templates/apps/design-studio/previews/" + path.split("/").at(-1), import.meta.url), "utf8"))(ctx);
    }
  });
}

async function prepare(componentType, { workTab } = {}) {
  const profile = normalizeDesignProfile({ ...createDefaultDesignProfile(), systemUI: createEmptySystemUI() });
  const calls = [];
  const Studio = createStudio(profile, calls);
  if (workTab) Studio.lastSelectedWorkTab = workTab;
  const app = Object.create(Studio.prototype);
  Object.assign(app, { _draft: profile, _target: "world", _selectedComponentType: componentType, _selectedCustomization: "palette",
    _systemUILevel: "component", _systemUIVariant: "contained", _dirtyFlag: false, _componentSearchQuery: "", _preserveComponentOverrides: true });
  return { Studio, app, calls, context: await Studio.prototype._prepareContext.call(app, {}) };
}

test("as abas da bancada dependem do que o catálogo oferece ao componente", async () => {
  const button = await prepare("button");
  assert.deepEqual(button.context.workTabs.map(tab => tab.id), ["appearance", "behavior", "compare", "code", "examples"]);
  assert.equal(button.context.selectedSystemComponentPanels, "<i>panels</i>");
  assert.deepEqual(button.calls, [false, true]);

  const checkbox = await prepare("checkbox");
  assert.deepEqual(checkbox.context.workTabs.map(tab => tab.id), ["appearance", "behavior", "code", "examples"]);
  assert.equal(checkbox.context.selectedSystemComponentPanels, "");
  assert.deepEqual(checkbox.calls, [false], "sem painéis extras não há segunda renderização");
});

test("a aba escolhida é lembrada e cai para a primeira quando o componente não a tem", async () => {
  assert.equal((await prepare("button", { workTab: "code" })).context.selectedWorkTab, "code");
  assert.equal((await prepare("checkbox", { workTab: "compare" })).context.selectedWorkTab, "appearance");
  assert.equal((await prepare("checkbox", { workTab: "behavior" })).context.selectedWorkTab, "behavior");
});

test("o template renderiza só o painel da aba atual como visível", async () => {
  const { context } = await prepare("checkbox", { workTab: "behavior" });
  const html = compileHandlebarsSubset(template)(context);
  const panel = id => new RegExp(`<section[^>]*data-design-work-panel="${id}"[^>]*>`).exec(html)?.[0] ?? "";
  assert.ok(panel("behavior") && !/\bhidden\b/.test(panel("behavior")));
  assert.match(panel("appearance"), /\bhidden\b/);
  assert.match(panel("examples"), /\bhidden\b/);
  assert.match(html, /data-design-work-tab="behavior"[^>]*aria-selected="true"/);
  assert.match(html, /data-design-work-tab="appearance"[^>]*aria-selected="false"/);
});

test("os painéis Comparar (parcial) e Código (bancada) respeitam a aba atual", async () => {
  const render = (tab) => compileHandlebarsSubset(actionsPartial)({ previewPanels: true, selectedWorkTab: tab, selectedSystemComponent: { id: "button" }, selectedSystemComponentOptions: {} });
  const tag = (html, id) => new RegExp(`<section[^>]*data-design-work-panel="${id}"[^>]*>`).exec(html)?.[0] ?? "";
  const open = (html, id) => tag(html, id) !== "" && !/\bhidden\b/.test(tag(html, id));
  assert.equal(open(render("compare"), "compare"), true);
  assert.equal(open(render("code"), "compare"), false);
  const { context } = await prepare("checkbox", { workTab: "code" });
  const html = compileHandlebarsSubset(template)(context);
  assert.equal(open(html, "code"), true);
  assert.match(html, /data-design-code="html"[^>]*>&lt;input|data-design-code="html"[^>]*>&lt;/, "o HTML gerado do Checkbox aparece no painel");
});

function wire(app, Studio) {
  const listeners = [];
  const nodes = {};
  const root = {
    addEventListener: (type, callback) => listeners.push({ type, callback }),
    querySelectorAll: selector => nodes[selector] ?? [],
    querySelector: () => null,
    contains: () => true
  };
  app.element = root;
  app.render = async () => {};
  return { root, listeners, nodes, ready: Studio.prototype._onRender.call(app, {}, {}) };
}
const click = (listeners, target) => { for (const l of listeners.filter(item => item.type === "click")) l.callback({ target, preventDefault() {} }); };
const fakeEl = (dataset, extra = {}) => ({ dataset, hidden: false, attrs: {}, classes: new Set(), classList: { toggle(name, on) { on ? this.owner.classes.add(name) : this.owner.classes.delete(name); } }, setAttribute(name, value) { this.attrs[name] = value; }, ...extra });

test("clicar numa aba alterna os painéis sem re-renderizar e memoriza a escolha", async () => {
  const { Studio, app } = await prepare("button");
  const tabs = ["appearance", "behavior", "code"].map(id => { const el = fakeEl({ designWorkTab: id }); el.classList.owner = el; return el; });
  const panels = ["appearance", "behavior", "code"].map(id => fakeEl({ designWorkPanel: id }));
  const { listeners, nodes, ready } = wire(app, Studio);
  nodes["[data-design-work-tab]"] = tabs; nodes["[data-design-work-panel]"] = panels;
  await ready;
  let rendered = 0; app.render = async () => { rendered += 1; };
  click(listeners, { closest: selector => selector === "[data-design-work-tab]" ? tabs[2] : null });
  assert.deepEqual(panels.map(panel => panel.hidden), [true, true, false]);
  assert.deepEqual(tabs.map(tab => tab.attrs["aria-selected"]), ["false", "false", "true"]);
  assert.equal(Studio.lastSelectedWorkTab, "code");
  assert.equal(rendered, 0);
});

test("restaurar herança e resetar o nível funcionam em todos os componentes com cascata, não só no Button", async () => {
  let checked = 0;
  for (const id of SYSTEM_UI_CASCADE_COMPONENT_IDS) {
    const profile = normalizeDesignProfile({ ...createDefaultDesignProfile(), systemUI: createEmptySystemUI() });
    const { Studio, app, context } = await prepare(id);
    const visual = context.selectedSystemUIProperties.find(prop => prop.type === "enum" || prop.type === "number");
    if (!visual) continue;
    const value = visual.type === "number" ? Number(visual.value) + 1 : (visual.choices.find(choice => !choice.selected)?.value ?? visual.value);
    app._draft = normalizeDesignProfile({ ...profile, systemUI: setSystemUIOverride(profile.systemUI, { level: "component", componentId: id }, visual.key, value) });
    assert.equal(resolveSystemUIProp(app._draft.systemUI, id, visual.key).origin, "component", `${id}: override aplicado`);
    app._applyPreview = () => {};
    const { listeners, ready } = wire(app, Studio);
    await ready;
    click(listeners, { closest: selector => selector === "[data-design-system-ui-restore-property]" ? { dataset: { designSystemUiRestoreProperty: visual.key } } : null });
    assert.notEqual(resolveSystemUIProp(app._draft.systemUI, id, visual.key).origin, "component", `${id}: restaurar herança deve remover o override`);
    checked += 1;
  }
  assert.ok(checked >= SYSTEM_UI_CASCADE_COMPONENT_IDS.length - 2, `testou ${checked} componentes`);
});

test("o Estúdio tem janela própria, limitada à tela e redimensionável; a Biblioteca não muda", async () => {
  const make = (inner) => {
    const received = [];
    globalThis.window = inner;
    class Base { constructor(options) { received.push(options); } async _prepareContext() { return {}; } }
    const Studio = createDesignStudioApplicationClass({ ApplicationV2: Base, HandlebarsApplicationMixin: B => B, design: { getProfile() {}, saveProfile() {} }, renderTemplate: async () => "" });
    new Studio();
    return { Studio, size: received[0].position };
  };
  const saved = globalThis.window;
  try {
    assert.deepEqual(make({ innerWidth: 2560, innerHeight: 1440 }).size, { width: 1200, height: 760 });
    assert.deepEqual(make({ innerWidth: 800, innerHeight: 600 }).size, { width: 768, height: 568 });
    const { Studio } = make({ innerWidth: 1920, innerHeight: 1080 });
    assert.equal(Studio.DEFAULT_OPTIONS.window.resizable, true);
    assert.equal(Studio.DEFAULT_OPTIONS.position.minWidth, undefined, "sem dimensões mínimas fixas");
  } finally { globalThis.window = saved; }
  const library = readFileSync(new URL("../scripts/library/library-application.js", import.meta.url), "utf8");
  assert.match(library, /position: \{ width: 900, height: 600 \}/);
});

test("a árvore da esquerda dirige o escopo de edição: família, componente e variante", async () => {
  const { Studio, app } = await prepare("button");
  app._applyPreview = () => {};
  const { listeners, ready } = wire(app, Studio);
  await ready;
  const clickWith = dataset => click(listeners, { closest: selector => (selector.includes("data-design-scope-family") ? { dataset } : null) });

  clickWith({ designScopeFamily: "selection" });
  assert.equal(app._systemUILevel, "family");
  assert.equal(getSystemUIComponent(app._selectedComponentType).category, "selection", "o escopo de outra família seleciona um componente dela para a prévia");

  clickWith({ designScopeFamily: "actions" });
  assert.equal(app._selectedComponentType !== "button" ? getSystemUIComponent(app._selectedComponentType).category : "actions", "actions");

  clickWith({ designComponentItem: "button" });
  assert.deepEqual([app._selectedComponentType, app._systemUILevel], ["button", "component"]);

  clickWith({ designScopeVariant: "outlined" });
  assert.deepEqual([app._systemUILevel, app._systemUIVariant], ["variant", "outlined"]);
  assert.equal(app._effectiveVariant("button"), "outlined", "a variante editada é a exibida na prévia");
  assert.notEqual(app._draft.systemComponentOptions.button.variant, "outlined", "mas não é gravada no perfil");
  assert.equal(Studio.lastSystemUILevel, "variant");

  clickWith({ designScopeVariant: "inexistente" });
  assert.equal(app._systemUIVariant, "outlined", "variante inválida é ignorada");
});

test("a árvore só mostra escopos filhos sob o componente selecionado e marca o escopo ativo", async () => {
  const { context } = await prepare("button");
  const inputs = context.systemComponentGroups.find(group => group.id === "inputs");
  const button = inputs.components.find(item => item.id === "button");
  assert.ok(button.hasVariants && button.variants.length > 1);
  assert.deepEqual({ value: button.family.value, label: button.family.label, scopeActive: button.family.scopeActive }, { value: "actions", label: "Ações", scopeActive: false });
  const others = context.systemComponentGroups.flatMap(group => group.components).filter(item => item.id !== "button");
  assert.ok(others.every(item => !item.hasVariants && item.family === null));
  assert.ok(button.scopeActive && button.selected);
  assert.equal(context.selectedSystemUIScopePath, "Ações › Button");
});

test("a árvore agrupa como o Material UI sem alterar a família do cascade", async () => {
  const { SYSTEM_UI_COMPONENTS, SYSTEM_UI_NAV_GROUPS } = await import("../scripts/core/system-ui-components.js");
  assert.deepEqual(SYSTEM_UI_NAV_GROUPS.map(group => group.label), ["Entradas", "Exibição de dados", "Feedback", "Superfícies", "Navegação", "Utilitários"]);
  const listed = SYSTEM_UI_NAV_GROUPS.flatMap(group => group.components);
  assert.deepEqual([...listed].sort(), Object.keys(SYSTEM_UI_COMPONENTS).sort(), "cada componente do catálogo aparece uma única vez");
  assert.equal(new Set(listed).size, listed.length);

  // O agrupamento é só de navegação: Button continua na família "actions" e Slider em "inputs".
  const { context } = await prepare("slider");
  assert.equal(context.systemComponentGroups.find(group => group.id === "inputs").components.find(item => item.id === "slider").family.value, "inputs");
  const html = compileHandlebarsSubset(template)(context);
  assert.match(html, /data-design-nav-group="data-display"/);
  assert.match(html, /data-design-scope-family="inputs"/);
  assert.match(html, /Toda a família Campos/);
});

test("a aba Estrutura lista controles por família e reflete o override salvo", async () => {
  const { app, context } = await prepare("button");
  assert.deepEqual(context.structureGroups.map(group => [group.familyId, group.controls.map(c => c.prop)]), [["actions", ["container", "border"]], ["navigation", ["tabStyle"]]]);
  const container = context.structureGroups[0].controls[0];
  assert.equal(container.overridden, false);
  assert.deepEqual(container.choices.filter(c => c.selected).map(c => c.value), ["auto"]);

  app._setStructure("actions", "container", "none");
  const after = (await Studio_prepareFrom(app)).structureGroups[0].controls[0];
  assert.equal(after.overridden, true);
  assert.deepEqual(after.choices.filter(c => c.selected).map(c => c.value), ["none"]);

  const html = compileHandlebarsSubset(template)({ ...context, structureGroups: (await Studio_prepareFrom(app)).structureGroups, selectedCustomization: "structure" });
  assert.doesNotMatch(/<section[^>]*id="nexus-design-structure"[^>]*>/.exec(html)[0], /\bhidden\b/);
  const pressed = [...html.matchAll(/<button[^>]*aria-pressed="true"[^>]*data-design-structure-prop="container"[^>]*data-design-structure-value="([^"]+)"/g)].map(m => m[1]);
  assert.deepEqual(pressed, ["none"], "só a escolha salva aparece pressionada");
  assert.match(html, /data-design-structure-restore="true"/);
});

async function Studio_prepareFrom(app) {
  return app.constructor === Object ? {} : Object.getPrototypeOf(app).constructor.prototype._prepareContext.call(app, {});
}

test("clicar na aba Estrutura grava no nível família, volta ao padrão limpando e rejeita valores inválidos", async () => {
  const { Studio, app } = await prepare("button");
  app._applyPreview = () => {};
  const { listeners, ready } = wire(app, Studio);
  await ready;
  const clickWith = dataset => click(listeners, { closest: selector => (selector.includes("data-design-structure-prop") ? { dataset } : null) });
  const stored = () => app._draft.systemUI.families?.actions?.container;

  clickWith({ designStructureFamily: "actions", designStructureProp: "container", designStructureValue: "filled" });
  assert.equal(stored(), "filled");
  assert.equal(app._dirty, true);

  clickWith({ designStructureFamily: "actions", designStructureProp: "container", designStructureValue: "inexistente" });
  assert.equal(stored(), "filled", "valor inválido é ignorado");
  clickWith({ designStructureFamily: "actions", designStructureProp: "color", designStructureValue: "primary" });
  assert.equal(app._draft.systemUI.families?.actions?.color, undefined, "só as props de estrutura são graváveis por aqui");

  clickWith({ designStructureFamily: "actions", designStructureProp: "container", designStructureValue: "auto" });
  assert.equal(stored(), undefined, "o valor padrão limpa o override");
  clickWith({ designStructureFamily: "actions", designStructureProp: "border", designStructureValue: "solid" });
  clickWith({ designStructureFamily: "actions", designStructureProp: "border", designStructureRestore: "true" });
  assert.equal(app._draft.systemUI.families?.actions?.border, undefined, "Restaurar padrão limpa o override");
});

test("o layout de três colunas do Estúdio tem uma única definição base de colunas", () => {
  const css = readFileSync(new URL("../styles/nexus-actor-sheet-quality.css", import.meta.url), "utf8");
  // ^ sem indentação: só regras de nível raiz (os blocos @container são indentados e responsivos de propósito).
  const base = css.match(/^html\.nexus-design-system [^\n{]*\.nexus-design-studio-body\.nexus-design-studio-layout\s*\{[^}]*grid-template-columns:[^;}]+/gm) ?? [];
  assert.equal(base.length, 1, "colunas redefinidas em vários lugares escondem qual regra vale");
  assert.match(base[0], /minmax\(168px,\s*190px\)\s+minmax\(320px,\s*1fr\)\s+minmax\(190px,\s*220px\)/);
  // Responsividade preservada: duas colunas e empilhado nos blocos de container.
  assert.match(css, /@container nexus-design-studio \(max-width: 720px\)[\s\S]*?grid-template-columns:\s*minmax\(145px,\s*172px\)\s+minmax\(0,\s*1fr\)/);
  assert.match(css, /@container nexus-design-studio \(max-width: 520px\)[\s\S]*?grid-template-columns:\s*minmax\(0,\s*1fr\)/);
});

// ---- A. Variante configurada x variante de prévia ----------------------------------------------
const snapshot = app => JSON.stringify(app._draft);

test("escolher uma variante de prévia não altera o perfil nem o marca como modificado", async () => {
  const { Studio, app } = await prepare("button");
  app._applyPreview = () => {};
  app._dirty = false;
  const before = snapshot(app);
  assert.equal(app._selectScope({ level: "variant", componentId: "button", variant: "outlined" }), true);
  assert.equal(snapshot(app), before, "o perfil persistido continua idêntico");
  assert.equal(app._dirty, false);
  assert.equal(app._effectiveVariant("button"), "outlined");
  assert.notEqual(app._viewProfile(), app._draft, "a prévia usa um perfil de visualização");
  assert.equal(app._viewProfile().systemComponentOptions.button.variant, "outlined");
  assert.equal(snapshot(app), before, "montar o perfil de visualização também não muta o rascunho");
});

test("prévia e código usam a variante temporária e o painel de comportamento mostra a configurada", async () => {
  const { app } = await prepare("button");
  app._applyPreview = () => {};
  const persisted = app._draft.systemComponentOptions.button.variant;
  app._selectScope({ level: "variant", componentId: "button", variant: persisted === "text" ? "outlined" : "text" });
  const temporary = app._effectiveVariant("button");
  assert.match(app._generateCode().html, new RegExp(`data-variant="${temporary}"`));
  const context = await Studio_prepareFrom(app);
  assert.equal(context.selectedSystemUIVariant, temporary);
  const behaviorVariant = context.selectedSystemComponentProperties.find(item => item.key === "variant");
  assert.equal(behaviorVariant.value, persisted, "comportamento mostra o valor persistido");
  assert.match(context.selectedSystemComponentCode.html, new RegExp(`data-variant="${temporary}"`));
});

test("seleção inválida não altera o contexto parcialmente", async () => {
  const { app } = await prepare("button");
  app._applyPreview = () => {};
  const state = () => JSON.stringify([app._selectedComponentType, app._systemUILevel, app._systemUIVariant, app._previewVariants, app._draft]);
  const before = state();
  assert.equal(app._selectScope({ level: "variant", componentId: "checkbox", variant: "contained" }), false, "variante inexistente no componente");
  assert.equal(app._selectScope({ level: "variant", componentId: "button", variant: "inexistente" }), false);
  assert.equal(app._selectScope({ level: "variant", componentId: "inexistente", variant: "text" }), false);
  assert.equal(app._selectScope({ level: "galáxia", componentId: "button" }), false);
  assert.equal(state(), before);
});

test("trocar de componente e voltar preserva a prévia temporária sem tocar no perfil", async () => {
  const { app } = await prepare("button");
  app._applyPreview = () => {};
  app._dirty = false;
  const before = snapshot(app);
  app._selectScope({ level: "variant", componentId: "button", variant: "text" });
  app._selectScope({ level: "component", componentId: "tabs" });
  assert.equal(app._systemUILevel, "component");
  app._selectScope({ level: "variant", componentId: "tabs", variant: app._draft.systemComponentOptions.tabs ? getSystemUIComponent("tabs").variants.at(-1) : "standard" });
  app._selectScope({ level: "component", componentId: "button" });
  assert.equal(app._effectiveVariant("button"), "text");
  assert.equal(app._systemUIVariant, "text");
  assert.equal(snapshot(app), before);
  assert.equal(app._dirty, false);
});

test("mudar a variante configurada pelo comportamento vale na prévia e descarta a temporária", async () => {
  const { app } = await prepare("button");
  app._applyPreview = () => {};
  app._selectScope({ level: "variant", componentId: "button", variant: "text" });
  app._onProfileInput({ target: { closest: selector => (selector.includes("data-design-system-component-option") ? { dataset: { designSystemComponentOption: "button:variant" }, value: "outlined" } : null) } });
  assert.equal(app._draft.systemComponentOptions.button.variant, "outlined");
  assert.equal(app._effectiveVariant("button"), "outlined");
  assert.equal(app._systemUIVariant, "outlined");
  assert.equal(app._dirty, true);
});

test("restaurar herança e restaurar nível atuam na variante em prévia e mantêm o perfil coerente", async () => {
  const { Studio, app } = await prepare("button");
  app._applyPreview = () => {};
  const { listeners, ready } = wire(app, Studio);
  await ready;
  app._selectScope({ level: "variant", componentId: "button", variant: "outlined" });
  const target = { level: "variant", componentId: "button", variant: "outlined" };
  const resolved = () => resolveSystemUIProp(app._draft.systemUI, "button", "size", { variant: "outlined" });
  app._draft.systemUI = setSystemUIOverride(app._draft.systemUI, target, "size", "large");
  assert.deepEqual([resolved().value, resolved().origin], ["large", "variant"]);
  click(listeners, { closest: selector => (selector === "[data-design-system-ui-restore-property]" ? { dataset: { designSystemUiRestoreProperty: "size" } } : null) });
  assert.notEqual(resolved().origin, "variant", "restaurar herança remove o override da variante em prévia");
  app._draft.systemUI = setSystemUIOverride(app._draft.systemUI, target, "size", "small");
  click(listeners, { closest: selector => (selector === "[data-design-system-ui-reset-level]" ? { dataset: {} } : null) });
  assert.notEqual(resolved().origin, "variant", "restaurar nível limpa a variante em prévia");
});

test("opções estruturais re-renderizam uma vez ao confirmar e devolvem o foco; as demais não re-renderizam", async () => {
  const { app } = await prepare("select");
  app._applyPreview = () => {};
  let renders = 0;
  app.render = async () => { renders += 1; };
  const focused = [];
  app.element = { querySelector: selector => ({ focus: () => focused.push(selector) }) };
  const control = key => ({ dataset: { designSystemComponentOption: `select:${key}` }, checked: true, value: "" });
  const event = key => ({ target: { closest: selector => (selector.includes("data-design-system-component-option") ? control(key) : null) } });

  app._onProfileInput(event("clearable"));
  assert.equal(renders, 0, "enquanto edita não re-renderiza (não perde o foco)");
  assert.equal(app._markupStale, true);
  app._onProfileChange(event("clearable"));
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(renders, 1);
  assert.deepEqual(focused, ['[data-design-system-component-option="select:clearable"]']);
  assert.equal(app._markupStale, false);

  // Opção que o adapter já reescreve sozinho: nunca re-renderiza.
  app._onProfileInput(event("disabled"));
  app._onProfileChange(event("disabled"));
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(renders, 1);
});

test("coluna direita: cada valor indica o nível exato de onde é herdado ou personalizado", async () => {
  const { Studio, app } = await prepare("button");
  const props = async () => Object.fromEntries((await Studio.prototype._prepareContext.call(app, {})).selectedSystemUIProperties.map(p => [p.key, p]));
  assert.equal((await props()).borderRadius.originLabel, "Herdado das configurações globais");
  assert.equal((await props()).borderRadius.origin, "global");
  // família
  app._draft.systemUI = setSystemUIOverride(app._draft.systemUI, { level: "family", familyId: "actions" }, "borderRadius", 3);
  assert.equal((await props()).borderRadius.originLabel, "Herdado da família Ações");
  // componente
  app._draft.systemUI = setSystemUIOverride(app._draft.systemUI, { level: "component", componentId: "button" }, "borderRadius", 4);
  assert.equal((await props()).borderRadius.originLabel, "Personalizado em Button");
  // variante
  app._draft.systemUI = setSystemUIOverride(app._draft.systemUI, { level: "variant", componentId: "button", variant: "contained" }, "borderRadius", 5);
  assert.match((await props()).borderRadius.originLabel, /^Personalizado na variante \S+/);
  assert.equal((await props()).borderRadius.value, 5);
  // outra variante enxerga o valor do componente, não o da variante vizinha
  app._systemUIVariant = "outlined"; app._previewVariants = { button: "outlined" };
  assert.equal((await props()).borderRadius.originLabel, "Personalizado em Button");
  assert.equal((await props()).borderRadius.value, 4);
  // padrão do catálogo para uma propriedade sem nenhum override ou global
  const plain = Object.values(await props()).find(p => p.origin === "default");
  assert.ok(plain && plain.originLabel === "Padrão do catálogo");
});

test("coluna direita: origem vira ponto com nome no title, sem texto explicativo por campo", () => {
  assert.match(template, /<i class="nexus-design-origin" data-origin="\{\{origin\}\}" title="\{\{originLabel\}\}"/);
  assert.doesNotMatch(template, /<small>\{\{originLabel\}\}<\/small>/);
  assert.doesNotMatch(template, /Ordem de herança|Edite somente as propriedades/);
});

test("escopo e estilo ficam num seletor compacto da prévia, não na árvore de componentes", async () => {
  const { context } = await prepare("button");
  const html = compileHandlebarsSubset(template)({ ...context, selectedSystemComponentPreview: "" });
  const tree = html.slice(html.indexOf("nexus-design-component-tree"), html.indexOf("nexus-design-studio-editor"));
  assert.doesNotMatch(tree, /data-design-scope-(family|variant|component)/, "a árvore só lista componentes");
  const seg = html.slice(html.indexOf("nexus-design-seg"), html.indexOf("nexus-design-component-preview"));
  assert.match(seg, /data-design-scope-family="actions"/);
  assert.match(seg, /data-design-scope-component="button"/);
  for (const variant of getSystemUIComponent("button").variants) assert.match(seg, new RegExp(`data-design-scope-variant="${variant}"`));
});

test("a árvore nasce recolhida, exceto o grupo do componente selecionado, e nenhum componente some", async () => {
  const { SYSTEM_UI_NAV_GROUPS } = await import("../scripts/core/system-ui-components.js");
  const { app, context } = await prepare("slider");
  const groups = context.systemComponentGroups;
  assert.deepEqual(groups.filter(group => group.expanded).map(group => group.id), ["inputs"]);
  assert.deepEqual(groups.map(group => group.count), SYSTEM_UI_NAV_GROUPS.map(group => group.components.length));
  const html = compileHandlebarsSubset(template)(context);
  assert.equal([...html.matchAll(/data-design-group-toggle="[^"]+" aria-expanded="true"/g)].length, 1);
  assert.equal([...html.matchAll(/class="nexus-design-component-group-items" id="[^"]+" hidden/g)].length, SYSTEM_UI_NAV_GROUPS.length - 1);
  // Itens de grupos recolhidos continuam no DOM (a busca precisa encontrá-los) e o grupo do item escolhido abre.
  assert.equal([...html.matchAll(/data-design-component-item="/g)].length, SYSTEM_UI_NAV_GROUPS.flatMap(group => group.components).length);
  app._revealGroupOf("tabs");
  assert.ok(app._groups().has("navigation"));
});

test("o topo mostra perfil, predefinição e estado de edição; o escopo descreve o efeito real", async () => {
  const { context } = await prepare("button");
  const html = compileHandlebarsSubset(template)(context);
  assert.match(html, /nexus-design-studio-profile">\s*<strong>[^<]+<\/strong>\s*<small data-design-edit-state/, "nome do perfil sem repetir a predefinição quando ela tem o mesmo nome");
  assert.equal([...html.matchAll(/data-design-edit-state/g)].length, 1, "um único indicador de alterações");
  assert.match(html, /data-design-target/);
  assert.match(html, />Todos em Ações<\/button>/);
  assert.match(html, /data-design-scope-component="button"[^>]*>Button<\/button>/);
  assert.doesNotMatch(html, />Família<\/button>|>Componente<\/button>/);
  assert.match(html, /Toda a família Ações: [^"]*Button/);
});
