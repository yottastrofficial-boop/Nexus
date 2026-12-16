import { createNexusServiceRegistry } from "./core/service-registry.js";
import { createNexusDiagnostics } from "./core/system-diagnostics.js";
import { NexusActorSheet } from "./sheets/actor-sheet-v1.0.0.js";
import { NEXUS_SKILLS, NEXUS_ATTRIBUTES, evaluateNexusSkillFormula } from "./core/skills.js";
import { NEXUS_RULEBOOK_PROPERTY_DEFINITIONS, getNexusRulebookPropertyValue } from "./core/property-schema.js";
import { normalizeNexusFormulaIdentifier, normalizeNexusPropertyPath } from "./core/property-paths.js";
import { evaluateNexusFormula, evaluateNexusExpression } from "./core/formula-engine.js";
import { isSafeActorAliasKey, normalizeActorAliasDefinition } from "./core/actor-aliases.js";
import { createNexusActorPropertyRuntime } from "./core/actor-property-runtime.js";
import { createActorPropertyReadService } from "./core/actor-property-read-service.js";
import { createActorPropertyWriteService } from "./core/actor-property-write-service.js";
import { buildPropertyPickerCatalog } from "./core/property-catalog.js";
import { DEFAULT_FOUNDRY_TOKEN_IMAGE, isUsableTokenSource, isMediaSource } from "./sheets/actor-sheet-media.js";
import { installNexusActorDocumentLifecycle } from "./core/actor-document-lifecycle.js";
import { installNexusLibraryActorOrganization } from "./core/library-document-organization.js";
import { createMediaFormatRegistry } from "./core/media-format-registry.js";
import { createLogicRegistry } from "./core/logic-registry.js";
import { createNexusLogicSchemas } from "./core/logic-schemas.js";
import { createLogicRuntime } from "./core/logic-runtime.js";
import { installFoundryLogicIntegration } from "./core/foundry-logic-integration.js";
import { loadLogicLibrary, saveLogicAsset, deleteLogicAsset } from "./core/logic-library.js";
import { createMediaCapabilityService, createMediaProcessingPipeline, createBrowserMediaAdapter, createWorkerMediaAdapter, installNexusMediaWorkerRuntime } from "./core/media-service.js";
import { createFoundryMediaStorageAdapter, createMediaStorageRouter, createIndexedDbMediaCache, createMediaCacheKey } from "./core/media-storage.js";
import { createResourceLifecycleManager } from "./core/resource-lifecycle.js";
import { createFoundryDocumentBridge } from "./core/foundry-document-bridge.js";
import { installFoundrySidebarTransfer } from "./core/foundry-sidebar-transfer.js";
import { createDefaultLibraryResourceRegistry } from "./core/library-resource-registry.js";
import { createNexusExpressionEngine } from "./core/nexus-expression-engine.js";
import { createNexusChatService } from "./core/nexus-chat-service.js";
import { createNexusChatComposer } from "./core/nexus-chat-composer.js";
import { createFoundryAudioAdapter } from "./core/foundry-audio-adapter.js";
import { createLibraryApplicationClass } from "./library/library-application.js";
import { createWorkspaceManager } from "./core/workspace-manager.js";
import { createFoundryWorkspaceSessionManager } from "./core/workspace-session-manager.js";
import { createWorkspaceWindowCoordinator } from "./core/workspace-window-coordinator.js";
import { normalizeLibraryPreferences, getLibraryFolderIdByPath, updateLibraryPreferences } from "./core/library-preferences.js";
import { createLibraryBackupService } from "./library/library-backup-service.js";
import { createLibraryTransferRegistry } from "./core/library-transfer-registry.js";
import { createLibraryResourceRepository } from "./core/library-resource-repository.js";
import {
  createActorFromLibraryTemplate,
  planActorLibraryTemplateUpdate,
  applyActorLibraryTemplateUpdate
} from "./core/actor-library-template.js";
import { registerFoundryLibraryTransferAdapters, getFoundryLibraryImportSources } from "./core/foundry-library-transfer.js";
import { promptSaveSheetResource } from "./core/library-sheet-save.js";
import { createLibraryModuleRegistry } from "./core/library-module-registry.js";
import { NEXUS_COMPONENTS } from "./core/component-types.js";
import { THEME_PALETTES, THEME_TOKENS, applyThemeTokens } from "./core/theme.js";
import { installNexusDesignSystem } from "./core/design-system.js";
import { createDesignStudioApplicationClass } from "./apps/design-studio.js";
import { createDesignLibraryService } from "./core/design-library.js";
import { getInteractionLibrary } from "./core/interactions.js";
import { NEXUS_LIBRARY_CATALOG } from "../assets/library/catalog.js";

Hooks.once("init", () => {
  // Registro próprio do NEXUS; adaptadores pesados serão carregados sob demanda.
  game.nexus ??= {};
  // Workspace Core is domain-agnostic; modules create isolated workspaces through this factory.
  game.nexus.workspace ??= {};
  game.nexus.workspace.createManager ??= options => createWorkspaceManager(options);
  game.nexus.workspace.createWindowCoordinator ??= options => createWorkspaceWindowCoordinator(options);
  game.nexus.workspace.createSessionManager ??= (workspace, options = {}) => createFoundryWorkspaceSessionManager({
    workspace,
    user: options.user ?? game.user,
    workspaceId: options.workspaceId,
    namespace: options.namespace ?? "nexus",
    flag: options.flag ?? "workspaceSessions",
    maxSerializedLength: options.maxSerializedLength
  });
  // Registro público de serviços: dependências compartilhadas por subsistemas,
  // módulos e futuras integrações, sem acoplamento à classe da ficha.
  game.nexus.services ??= createNexusServiceRegistry({ context: { systemId: "nexus", version: game.system.version } });
  const registerService = (name, factory, options = {}) => {
    if (!game.nexus.services.has(name)) game.nexus.services.register(name, factory, options);
    return game.nexus.services.resolveSync(name);
  };
  // Public facade properties can remain object-shaped while their factories
  // resolve only when a subsystem actually accesses them.
  const registerLazyService = (name, factory, target, property, options = {}) => {
    if (!game.nexus.services.has(name)) game.nexus.services.register(name, factory, options);
    game.nexus.services.defineAccessor(target, property, name);
  };
  // Diagnóstico público somente leitura; não resolve serviços lazy ao inspecionar.
  // Public property API is deliberately read-only; the write contract is reviewed separately.
  registerLazyService("actor.properties", () => {
    const getPath = (object, path) => {
      const parts = String(path ?? "").split(".");
      if (!path || parts.some(part => !part || ["__proto__", "prototype", "constructor"].includes(part))) return undefined;
      return parts.reduce((value, key) => value?.[key], object);
    };
    const getDefaultTokenImage = actor => {
      const systemTokenImage = String(getPath(actor?.system, "identity.token.img") ?? "").trim();
      const prototypeImage = String(actor?.prototypeToken?.texture?.src ?? actor?.prototypeToken?.img ?? "").trim();
      const actorImage = String(actor?.img ?? "").trim();
      return [systemTokenImage, prototypeImage, actorImage].find(isUsableTokenSource) ?? DEFAULT_FOUNDRY_TOKEN_IMAGE;
    };
    const runtime = createNexusActorPropertyRuntime({
      evaluateExpression: evaluateNexusExpression,
      evaluateFormula: evaluateNexusFormula,
      resolveFormulaIdentifier: normalizeNexusFormulaIdentifier,
      normalizePropertyPath: normalizeNexusPropertyPath,
      getDefaultTokenImage,
      getRulebookPropertyValue: getNexusRulebookPropertyValue,
      rulebookDefinitions: NEXUS_RULEBOOK_PROPERTY_DEFINITIONS,
      skills: NEXUS_SKILLS,
      attributes: NEXUS_ATTRIBUTES,
      getPath,
      normalizeAliasDefinition: alias => normalizeActorAliasDefinition(alias, () => foundry.utils.randomID()),
      safeAliasKey: isSafeActorAliasKey
    });
    const evaluateSkillFormula = (actor, skillKey, formula) =>
      evaluateNexusSkillFormula(actor, skillKey, formula, {
        resolveProperty: (propertyPath, owner) => runtime.resolve(owner, propertyPath).value
      });
    const writeService = createActorPropertyWriteService({
      runtime,
      evaluateExpression: evaluateNexusExpression,
      evaluateSkillFormula,
      resolveFormulaIdentifier: normalizeNexusFormulaIdentifier,
      isMediaSource,
      defaultTokenImage: DEFAULT_FOUNDRY_TOKEN_IMAGE,
      getDefaultTokenImage,
      getPath
    });
    return createActorPropertyReadService({
      runtime,
      buildCatalog: buildPropertyPickerCatalog,
      hooks: Hooks,
      writeService
    });
  }, game.nexus, "properties");
  registerLazyService("system.diagnostics", () => createNexusDiagnostics({
    registry: game.nexus.services,
    getSystemVersion: () => game.system?.version,
    getFoundryVersion: () => game.version ?? game.release?.version,
    isReady: () => game.ready === true
  }), game.nexus, "diagnostics");
  game.nexus.getDiagnostics = () => game.nexus.diagnostics.snapshot();
  // O Design System aplica o tema efetivo à interface NEXUS e às áreas nativas suportadas do Foundry.
  game.nexus.design = registerService("design", () => installNexusDesignSystem({
    gameRef: game,
    documentRef: document,
    hooks: Hooks,
    themeTokens: THEME_TOKENS,
    applyThemeTokens
  }));
  game.nexus.design.library = registerService("design.library", ({ design }) =>
    createDesignLibraryService({ getUser: () => game.user, design }), { dependencies: ["design"] });
  const DesignStudioApplication = registerService("design.studioClass", ({ design, "design.library": library }) =>
    createDesignStudioApplicationClass({
      ApplicationV2: foundry.applications.api.ApplicationV2,
      HandlebarsApplicationMixin: foundry.applications.api.HandlebarsApplicationMixin,
      design,
      library
    }), { dependencies: ["design", "design.library"] });
  // Settings and direct launch use the same ApplicationV2 class and singleton reference.
  const DesignStudioMenuApplication = DesignStudioApplication;
  game.nexus.design.Studio = DesignStudioApplication;
  game.nexus.design.StudioMenu = DesignStudioMenuApplication;
  game.nexus.design.registerStudio(DesignStudioMenuApplication);
  game.nexus.design.openStudio = () => {
    let application = game.nexus.design.application;
    if (!application || application.state === foundry.applications.api.ApplicationV2.RENDER_STATES.CLOSED) {
      application = new DesignStudioApplication();
      game.nexus.design.application = application;
    }
    if (application.rendered) {
      application.bringToFront?.();
      return Promise.resolve(application);
    }
    return Promise.resolve(application.render({ force: true })).then(() => application);
  };
  // Gerencia objetos transitórios em RAM, sem duplicar o cache IndexedDB.
  registerLazyService("resources", () => createResourceLifecycleManager(), game.nexus, "resources");
  // Referências leves a documentos Foundry; nenhuma listagem é carregada no init.
  game.nexus.documents = registerService("documents", () => createFoundryDocumentBridge({ gameRef: game, fromUuidRef: globalThis.fromUuid }));
  // Native Playlist/PlaylistSound controls: the Foundry document API owns playback state.
  game.nexus.audio ??= createFoundryAudioAdapter({ gameRef: game, resolveUuid: globalThis.fromUuid });
  // Chat bridge: templates and references use a safe parser and native ChatMessage.
  game.nexus.expressions ??= createNexusExpressionEngine({
    resolveReference: (path, context) => {
      const segments = String(path ?? "").split(".");
      let value = context;
      for (const key of segments) {
        if (!key || ["__proto__", "prototype", "constructor"].includes(key) || key.startsWith("_")) return undefined;
        if (value == null) return undefined;
        value = value[key];
        if (typeof value === "function") return undefined;
      }
      return value;
    },
    resolveUuid: async (uuid, path = "") => {
      const document = await globalThis.fromUuid?.(uuid);
      if (!document) return undefined;
      if (typeof document.testUserPermission === "function" &&
          !document.testUserPermission(game.user, "OBSERVER")) throw new Error("Sem permissão para consultar este documento.");
      if (!path) return document;
      let value = document;
      for (const key of String(path).split(".")) {
        if (!key || ["__proto__", "prototype", "constructor"].includes(key) || key.startsWith("_")) throw new Error("Caminho não permitido.");
        if (value == null) return undefined;
        value = value[key];
        if (typeof value === "function") return undefined;
      }
      return value;
    },
    roll: async (formula, context = {}) => {
      const safeFormula = await game.nexus.expressions.renderTemplate(String(formula), context);
      const roll = new Roll(safeFormula, context);
      await roll.evaluate();
      return roll.total;
    }
  });
  game.nexus.chat ??= createNexusChatService({
    gameRef: game,
    hooks: Hooks,
    expressionEngine: game.nexus.expressions,
    documentBridge: game.nexus.documents,
    audioAdapter: game.nexus.audio,
    resolveUuid: globalThis.fromUuid
  });
  game.nexus.chatComposer ??= createNexusChatComposer({
    hooks: Hooks,
    gameRef: game,
    documentRef: document,
    chatService: game.nexus.chat
  });
  // A primeira transferência nativa da Biblioteca para a sidebar importa cenas por meio da API V14.
  installFoundrySidebarTransfer({ documentRef: document, gameRef: game, documentBridge: game.nexus.documents });
  // Um catálogo único agrega recursos NEXUS, lógica e documentos Foundry por provedores.
  // Os provedores retornam metadados leves; o conteúdo completo é resolvido sob demanda.
  game.nexus.library ??= {};
  game.nexus.library.designProfiles ??= game.nexus.design.library;
  // Identidade Base/Compartilhada/Referência: definições persistidas no store
  // canônico, separadas das instâncias e das preferências visuais locais.
  registerLazyService("library.resources", () => createLibraryResourceRepository({
    getUser: () => game.user
  }), game.nexus.library, "resources");
  // Actors criados a partir de modelos recebem identidade própria e proveniência.
  game.nexus.library.createActorFromTemplate = async ({ uuid, name, folder } = {}) => {
    const template = await globalThis.fromUuid?.(String(uuid ?? ""));
    if (!template || template.documentName !== "Actor") {
      throw new Error("O UUID informado não resolve um Actor modelo acessível.");
    }
    return createActorFromLibraryTemplate(template, { ActorClass: globalThis.Actor, user: game.user, name, folder });
  };
  game.nexus.library.planActorTemplateUpdate = async ({ templateUuid, actorId, selectedPaths, overwriteLocal = false } = {}) => {
    const template = await globalThis.fromUuid?.(String(templateUuid ?? ""));
    const actor = game.actors?.get?.(String(actorId ?? ""));
    if (!template || template.documentName !== "Actor" || !actor) {
      throw new Error("Modelo ou Actor jogável não encontrado.");
    }
    return planActorLibraryTemplateUpdate(template, actor, { selectedPaths, overwriteLocal });
  };
  game.nexus.library.applyActorTemplateUpdate = async ({ templateUuid, actorId, selectedPaths, overwriteLocal = false } = {}) => {
    const template = await globalThis.fromUuid?.(String(templateUuid ?? ""));
    const actor = game.actors?.get?.(String(actorId ?? ""));
    if (!template || template.documentName !== "Actor" || !actor) {
      throw new Error("Modelo ou Actor jogável não encontrado.");
    }
    return applyActorLibraryTemplateUpdate(template, actor, { selectedPaths, overwriteLocal });
  };
  game.nexus.library.registry = registerService("library.registry", ({ documents }) => createDefaultLibraryResourceRegistry({
    getUser: () => game.user,
    getWorldFlows: () => {
      try { return game.settings.get("nexus", "interactionLibrary") ?? []; }
      catch { return []; }
    },
    documentBridge: documents,
    catalog: NEXUS_LIBRARY_CATALOG
  }), { dependencies: ["documents"] });
  game.nexus.library.list = options => game.nexus.library.registry.list(options);
  game.nexus.library.resolve = (reference, resource) => game.nexus.library.registry.resolve(reference, resource);
  game.nexus.library.getActions = (reference, resource) => game.nexus.library.registry.getActions(reference, resource);
  game.nexus.library.executeAction = (actionId, reference, resource, params) =>
    game.nexus.library.registry.executeAction(actionId, reference, resource, params);
  game.nexus.library.registerProvider = provider => game.nexus.library.registry.register(provider);
  game.nexus.library.getProviders = () => game.nexus.library.registry.getProviders();
  // Resolve stable canonical folders by path so module providers do not need
  // to create duplicate extension roots or mutate user folder preferences.
  game.nexus.library.getFolderId = path =>
    getLibraryFolderIdByPath(game.user?.getFlag?.("nexus", "libraryPreferences"), path);
  registerLazyService("library.transfers", () => createLibraryTransferRegistry(), game.nexus.library, "transfers");
  game.nexus.library.registerSourceAdapter = adapter => game.nexus.library.transfers.registerSource(adapter);
  game.nexus.library.registerDestinationAdapter = adapter => game.nexus.library.transfers.registerDestination(adapter);
  game.nexus.library.prepareTransfer = options => game.nexus.library.transfers.prepare(options);
  game.nexus.library.commitTransfer = (planId, context) => game.nexus.library.transfers.commit(planId, context);
  game.nexus.library.discardTransfer = planId => game.nexus.library.transfers.discard(planId);
  game.nexus.library.getTransferAdapters = () => ({
    sources: game.nexus.library.transfers.listSources(),
    destinations: game.nexus.library.transfers.listDestinations()
  });
  game.nexus.library.getFoundryImportSources = () => getFoundryLibraryImportSources({ gameRef: game });
  game.nexus.library.saveSheetResource = payload => promptSaveSheetResource(payload, {
    gameRef: game,
    componentTypes: NEXUS_COMPONENTS,
    getPreferences: () => game.user?.getFlag?.("nexus", "libraryPreferences"),
    savePreferences: updater => updateLibraryPreferences(game.user, updater)
  });
  if (!game.nexus.library._foundryTransferAdaptersInstalled) {
    game.nexus.library._foundryTransferAdaptersCleanup = registerFoundryLibraryTransferAdapters({
      transferRegistry: game.nexus.library.transfers,
      gameRef: game,
      documentBridge: game.nexus.documents,
      getPreferences: () => game.user?.getFlag?.("nexus", "libraryPreferences"),
      savePreferences: updater => updateLibraryPreferences(game.user, updater)
    });
    game.nexus.library._foundryTransferAdaptersInstalled = true;
  }
  // Módulos futuros contribuem com cards, pastas, provedores e adaptadores
  // para a Biblioteca universal; não criam catálogo ou janela paralelos.
  registerLazyService("library.modules", () => createLibraryModuleRegistry({
    libraryRegistry: game.nexus.library.registry,
    transferRegistry: game.nexus.library.transfers,
    getUser: () => game.user,
    getPreferences: () => game.user?.getFlag?.("nexus", "libraryPreferences"),
    savePreferences: updater => updateLibraryPreferences(game.user, updater)
  }), game.nexus.library, "modules", { dependencies: ["library.registry"] });
  game.nexus.library.registerModule = descriptor => game.nexus.library.modules.registerModule(descriptor);
  game.nexus.library.getModules = () => game.nexus.library.modules.getModules();
  game.nexus.library.getModuleCardTypes = () => game.nexus.library.modules.getCardTypes();
  game.nexus.library.getModuleCardType = id => game.nexus.library.modules.getCardType(id);
  game.nexus.library.ensureModuleFolders = () => game.nexus.library.modules.ensureFolders();
  registerLazyService("library.backup", () => createLibraryBackupService({
    getUser: () => game.user,
    getCatalog: () => NEXUS_LIBRARY_CATALOG,
    getThemePalettes: () => THEME_PALETTES,
    getWorldFlows: () => getInteractionLibrary(),
    setWorldFlows: entries => game.settings.set("nexus", "interactionLibrary", entries),
    getComponentTypes: () => Object.keys(NEXUS_COMPONENTS)
  }), game.nexus.library, "backup");
  // API pública de importação/exportação da Biblioteca. O serviço valida o pacote
  // e separa a prévia do commit para evitar sobrescritas silenciosas.
  game.nexus.library.exportBackup = () => game.nexus.library.backup.exportCode();
  game.nexus.library.prepareBackupImport = (source, options) =>
    game.nexus.library.backup.prepareImport(source, options);
  game.nexus.library.commitBackupImport = plan =>
    game.nexus.library.backup.commitImport(plan);
  game.nexus.library.importBackup = (source, options) =>
    game.nexus.library.backup.importCode(source, options);
  const LibraryApplication = registerService("library.applicationClass", ({ "library.registry": registry }) =>
    createLibraryApplicationClass({
      ApplicationV2: foundry.applications.api.ApplicationV2,
      HandlebarsApplicationMixin: foundry.applications.api.HandlebarsApplicationMixin,
      registry,
      getPreferences: () => normalizeLibraryPreferences(game.user?.getFlag?.("nexus", "libraryPreferences")),
      savePreferences: updater => updateLibraryPreferences(game.user, updater)
    }), { dependencies: ["library.registry"] });
  game.nexus.library.Application = LibraryApplication;
  const LibraryMenuApplication = class extends LibraryApplication {
    constructor(options = {}) {
      const current = game.nexus.library.application;
      const closedState = foundry.applications.api.ApplicationV2.RENDER_STATES?.CLOSED;
      const isClosed = closedState !== undefined && current?.state === closedState;
      if (current && !isClosed) {
        current.setContext({});
        return current;
      }
      if (game.nexus.library.application === current) game.nexus.library.application = null;
      super(options);
      this.setContext({});
      game.nexus.library.application = this;
    }
  };
  game.nexus.library.MenuApplication = LibraryMenuApplication;
  game.nexus.library.open = (context = {}) => {
    const namespace = game.nexus.library;
    namespace._nexusPendingLibraryContext = context;
    if (namespace._nexusLibraryOpenPromise) {
      return namespace._nexusLibraryOpenPromise.then(application => {
        application.setContext(namespace._nexusPendingLibraryContext ?? context);
        return application;
      });
    }
    let application = null;
    let tracked;
    tracked = Promise.resolve()
      .then(async () => {
        await namespace.workspaceRuntime?.coordinator?.waitForWindowClose?.("library-window");
        const current = namespace.application;
        const states = foundry.applications.api.ApplicationV2.RENDER_STATES ?? {};
        const currentIsReusable = Boolean(current && current.state !== states.CLOSED && current.state !== states.CLOSING);
        application = currentIsReusable ? current : new LibraryApplication();
        application.setContext(namespace._nexusPendingLibraryContext ?? context);
        namespace.application = application;
        application._nexusOpenPromise = tracked;
        await application.render({ force: true });
        application.bringToFront?.();
        return application;
      })
      .finally(() => {
        if (application?._nexusOpenPromise === tracked) delete application._nexusOpenPromise;
        if (application && !application.rendered && namespace.application === application) namespace.application = null;
        if (namespace._nexusLibraryOpenPromise === tracked) delete namespace._nexusLibraryOpenPromise;
        delete namespace._nexusPendingLibraryContext;
      });
    namespace._nexusLibraryOpenPromise = tracked;
    return tracked;
  };
  if (typeof game.settings?.registerMenu === "function" && !game.settings.menus?.has?.("nexus.universalLibrary")) {
    game.settings.registerMenu("nexus", "universalLibrary", {
      name: "Biblioteca Universal",
      label: "Abrir Biblioteca",
      hint: "Consulte, organize e reutilize os recursos disponíveis no NEXUS.",
      icon: "fa-solid fa-book-open",
      type: LibraryMenuApplication,
      restricted: false
    });
  }
  game.nexus.media ??= {};
  registerLazyService("media.formats", () => createMediaFormatRegistry(), game.nexus.media, "formats");
  registerLazyService("media.capabilities", ({ "media.formats": registry }) =>
    createMediaCapabilityService({ registry }), game.nexus.media, "capabilities", { dependencies: ["media.formats"] });
  registerLazyService("media.pipeline", ({ "media.capabilities": capabilityService, resources }) =>
    createMediaProcessingPipeline({
      capabilityService,
      resourceManager: resources,
      adapters: [createBrowserMediaAdapter(capabilityService)]
    }), game.nexus.media, "pipeline", { dependencies: ["media.capabilities", "resources"] });
  registerLazyService("media.storage", () => createMediaStorageRouter([
    createFoundryMediaStorageAdapter({
      FilePicker: foundry.applications.apps.FilePicker,
      extensions: CONST.UPLOADABLE_FILE_EXTENSIONS
    })
  ]), game.nexus.media, "storage");
  game.nexus.media.createWorkerAdapter = createWorkerMediaAdapter;
  game.nexus.media.installWorkerRuntime = installNexusMediaWorkerRuntime;
  game.nexus.media.createCacheKey = createMediaCacheKey;
  // Cache IndexedDB é instanciado apenas quando algum consumidor acessa .cache.
  if (globalThis.indexedDB?.open) {
    registerLazyService("media.cache", () => createIndexedDbMediaCache(), game.nexus.media, "cache");
  }

  game.nexus.logic ??= {};
  registerLazyService("logic.registry", () => createLogicRegistry({ schemas: createNexusLogicSchemas() }), game.nexus.logic, "registry");
  registerLazyService("logic.runtime", ({ "logic.registry": registry, "actor.properties": properties }) => {
    const resolveProperty = (path, context = {}) => {
      const actor = context.actor?.documentName === "Actor" ? context.actor : null;
      if (actor) {
        try { return properties.get(actor, path)?.value; }
        catch { return undefined; }
      }
      const parts = String(path ?? "").replace(/^@/, "").split(".");
      if (!parts.length || parts.some(part => !part || ["__proto__", "prototype", "constructor"].includes(part))) return undefined;
      let value = context;
      for (const part of parts) {
        if (!value || typeof value !== "object" || !Object.hasOwn(value, part)) return undefined;
        value = value[part];
      }
      return value;
    };
    return createLogicRuntime({ registry, resolveProperty });
  }, game.nexus.logic, "runtime", { dependencies: ["logic.registry", "actor.properties"] });
  if (!game.nexus.services.has("logic.foundryIntegration")) game.nexus.services.register("logic.foundryIntegration", ({ "logic.runtime": runtime }) => installFoundryLogicIntegration({ hooks: Hooks, runtime, gameRef: game, constRef: CONST }), { dependencies: ["logic.runtime"] });
  game.nexus.logic.setPermissionResolver = resolver => game.nexus.logic.runtime.setPermissionResolver(resolver);
  game.nexus.logic.registerAction = descriptor => game.nexus.logic.runtime.registerAction(descriptor);
  game.nexus.logic.getActionDefinitions = () => game.nexus.logic.runtime.getActionDefinitions();
  game.nexus.logic.getActionDefinition = type => game.nexus.logic.runtime.getActionDefinition(type);
  game.nexus.logic.validateActionConfig = (type, config) => game.nexus.logic.runtime.validateActionConfig(type, config);
  game.nexus.logic.registerFunction = descriptor => game.nexus.logic.runtime.registerFunction(descriptor);
  game.nexus.logic.runFlow = (flow, context) => game.nexus.logic.runtime.runFlow(flow, context);
  game.nexus.logic.simulateFlow = (flow, context) => game.nexus.logic.runtime.simulateFlow(flow, context);
  game.nexus.logic.dispatch = (eventName, context) => game.nexus.logic.runtime.dispatch(eventName, context);
  game.nexus.logic.getExecutors = () => ({
    actions: game.nexus.logic.runtime.actionTypes,
    actionDefinitions: game.nexus.logic.runtime.getActionDefinitions(),
    functions: game.nexus.logic.runtime.functionIds
  });
  game.nexus.logic.loadLibrary = () => loadLogicLibrary(game.user, game.nexus.logic.registry);
  game.nexus.logic.save = async asset => {
    const checked = game.nexus.logic.registry.validateAsset(asset);
    if (!checked.valid) throw new Error(checked.errors.join(" "));
    const saved = await saveLogicAsset(game.user, checked.asset);
    game.nexus.logic.registry.register(saved, { replace: true });
    return saved;
  };
  game.nexus.logic.remove = id => deleteLogicAsset(game.user, game.nexus.logic.registry, id);

  game.settings.register("nexus","interactionLibrary",{
    name:"Biblioteca de fluxos",
    scope:"client",
    config:false,
    type:Array,
    default:[]
  });
  console.log(`NEXUS | Inicializando sistema ${game.system.version}`);

  const { DocumentSheetConfig } = foundry.applications.apps;
  DocumentSheetConfig.registerSheet(foundry.documents.Actor, "nexus", NexusActorSheet, {
    types: ["player-character", "npc", "character"],
    makeDefault: true,
    label: "NEXUS — Ficha Modular"
  });
});

Hooks.once("ready", () => {
  void game.nexus?.library?.modules?.ensureFolders?.().catch(error =>
    console.warn("NEXUS | Não foi possível preparar pastas dos módulos da Biblioteca.", error));
  try {
    const report = game.nexus?.logic?.loadLibrary?.();
    if (report?.errors?.length) console.warn("NEXUS | Alguns ativos da Lógica não puderam ser carregados.", report.errors);
    console.info("NEXUS | Ativos lógicos carregados:", report?.loaded?.length ?? 0);
  } catch (error) {
    console.error("NEXUS | Falha ao carregar a Biblioteca de Lógica.", error);
  }
  try {
    game.nexus.logic.foundryIntegration = game.nexus.services.resolveSync("logic.foundryIntegration");
    console.info("NEXUS | Eventos do Foundry conectados à Lógica:", game.nexus.logic.foundryIntegration.bridge.hookCount);
  } catch (error) {
    console.error("NEXUS | Falha ao conectar eventos do Foundry à Lógica.", error);
  }
  console.log(`NEXUS | Sistema ${game.system.version} carregado. Ficha Canvas habilitada.`);
});

const DEFAULT_TOKEN_IMAGE = "icons/svg/mystery-man.svg";

// Actor document defaults and prototype-token synchronization are owned by a
// focused lifecycle adapter, not by the central bootstrap.
installNexusActorDocumentLifecycle({
  hooks: Hooks,
  foundryRef: foundry,
  gameRef: game,
  skills: NEXUS_SKILLS,
  defaultTokenImage: DEFAULT_TOKEN_IMAGE
});

// New world Actors receive a personal Library location based on their sheet type.
installNexusLibraryActorOrganization({ hooks: Hooks, gameRef: game });
