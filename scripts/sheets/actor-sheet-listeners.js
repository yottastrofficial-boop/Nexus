import { updateNexusLibraryCollection } from "../core/library-store.js";
import { createLibraryDefinition, createLibraryComponentInstance, planLibraryDefinitionUpdate } from "../core/library-models.js";
import { getLibraryMediaInsertionSource } from "../library/catalog-explorer.js";
import { applyScopedTheme } from "../core/theme.js";
import { createSheetLibraryDragPayload } from "./library-sheet-drag-transfer.js";
import { createUniversalCardModel, normalizeUniversalCard } from "../core/universal-card-model.js";
import { isAudioSource } from "./actor-sheet-media.js";
import { showUniversalContextMenu } from "../core/context-menu.js";

import { activateActorSheetSkillListeners } from "./actor-sheet-skill-listeners.js";
import { activateActorSheetResourceListeners } from "./actor-sheet-resource-listeners.js";

function createActorSheetLibraryContext(sheet) {
  sheet._getLibraryBackupService?.();
  const canApplyResource = (resource, resolved) => {
    const reference = resource?.reference ?? {};
    if (sheet.rendered !== true || reference.providerId !== "nexus-library") return false;
    if (["components", "groups", "layouts", "themes", "assets"].includes(reference.collection) || ["asset", "theme"].includes(reference.builtin)) return true;
    return reference.collection === "media" && Boolean(getLibraryMediaInsertionSource(resource, resolved));
  };
  const applyResource = async (resource, resolved) => {
    if (sheet.rendered !== true) {
      ui.notifications?.warn?.("Abra a ficha de destino para inserir este recurso.");
      return false;
    }
    const reference = resource?.reference ?? {};
    if (reference.providerId !== "nexus-library") return false;
    if (reference.collection === "components") return sheet._addSavedLibraryComponent?.(reference.id) ?? false;
    if (reference.collection === "groups") return sheet._addSavedGroupToCanvas?.(reference.id) ?? false;
    if (reference.collection === "layouts") return sheet._addSavedLayoutToActor?.(reference.id) ?? false;
    if (reference.collection === "themes") return sheet._applyLibraryCustomTheme?.(reference.id) ?? false;
    if (reference.builtin === "theme") return sheet._applyThemePreset?.(resolved?.id) ?? false;
    if (reference.collection === "media") {
      const source = getLibraryMediaInsertionSource(resource, resolved);
      if (!source || typeof sheet._addComponent !== "function") return false;
      return sheet._addComponent("asset-image", { template: { dataPath: source } });
    }
    if (reference.collection === "assets" || reference.builtin === "asset") {
      const componentType = String(resolved?.type ?? resolved?.componentType ?? "");
      if (!componentType || typeof sheet._addComponent !== "function") return false;
      return sheet._addComponent(componentType, { format: resolved?.format, template: resolved?.template ?? resolved?.settings ?? {} });
    }
    return false;
  };
  return {
    source: "actor-sheet",
    actorUuid: sheet.actor?.uuid,
    canApplyResource,
    applyResource,
    applyLabel: "Inserir na ficha",
    getUpdateInfo: async (resource, definition) => {
      if (sheet.rendered !== true || resource?.reference?.collection !== "components") return null;
      return planLibraryDefinitionUpdate(definition, await sheet._readLayouts());
    },
    canUpdateDefinition: (resource, definition) => {
      if (sheet.rendered !== true || resource?.reference?.collection !== "components") return false;
      const selectedIds = [...(sheet._selectedIds ?? [])];
      const targetId = selectedIds.length === 1 ? selectedIds[0] : selectedIds.length === 0 ? sheet._componentEditorTargetId : null;
      if (!targetId) return false;
      const component = sheet._currentLayout?.components?.find(item => item.id === targetId);
      return component?.libraryDefinitionId === resource.reference.id && component.type === definition?.type;
    },
    updateDefinition: async (resource, definition) => {
      if (sheet.rendered !== true || resource?.reference?.collection !== "components") return false;
      const selectedIds = [...(sheet._selectedIds ?? [])];
      const targetId = selectedIds.length === 1 ? selectedIds[0] : selectedIds.length === 0 ? sheet._componentEditorTargetId : null;
      if (!targetId || String(definition?.id) !== String(resource.reference.id)) return false;
      const layouts = await sheet._readLayouts();
      const active = sheet._activeLayoutId();
      const layout = layouts[active];
      const componentIndex = layout?.components?.findIndex(item => item.id === targetId) ?? -1;
      if (componentIndex < 0) return false;
      const component = layout.components[componentIndex];
      if (component.libraryDefinitionId !== resource.reference.id || component.type !== definition.type) return false;
      const selectedComponentSnapshot = foundry.utils.deepClone(component);
      let updatedDefinition = null;
      await updateNexusLibraryCollection(game.user, "components", entries => {
        const definitionIndex = entries.findIndex(entry => String(entry.id) === String(definition.id));
        if (definitionIndex < 0) throw new Error("A definição original não foi encontrada na Biblioteca.");
        const currentDefinition = entries[definitionIndex];
        const currentVersion = Math.max(1, Number(currentDefinition.version) || 1);
        if (currentVersion !== Math.max(1, Number(definition.version) || 1)) {
          throw new Error("A definição foi alterada desde que o Inspector foi aberto. Reabra o recurso e revise a versão atual.");
        }
        updatedDefinition = createLibraryDefinition({
          id: currentDefinition.id,
          type: currentDefinition.type,
          label: currentDefinition.label,
          version: currentVersion + 1,
          settings: { ...selectedComponentSnapshot },
          metadata: currentDefinition.metadata ?? {},
          history: [
            ...(currentDefinition.history ?? []).filter(entry => Number(entry.version) !== currentVersion),
            { version: currentVersion, settings: currentDefinition.settings ?? {} }
          ]
        });
        const nextEntries = [...entries];
        nextEntries[definitionIndex] = updatedDefinition;
        return nextEntries;
      });
      let latestLayouts;
      try {
        latestLayouts = await sheet._readLayouts();
      } catch (error) {
        ui.notifications?.warn?.("A definição foi salva na Biblioteca, mas a ficha não pôde ser relida. A instância foi preservada: " + error.message);
        return true;
      }
      const latestLayout = latestLayouts[active];
      const latestIndex = latestLayout?.components?.findIndex(item => item.id === targetId) ?? -1;
      const latestComponent = latestIndex >= 0 ? latestLayout.components[latestIndex] : null;
      if (!latestComponent || JSON.stringify(latestComponent) !== JSON.stringify(selectedComponentSnapshot)) {
        ui.notifications?.warn?.("A definição foi salva, mas a instância selecionada mudou durante a operação e foi preservada.");
        return true;
      }
      const updatedInstance = createLibraryComponentInstance(updatedDefinition, {
        id: latestComponent.id,
        position: { x: latestComponent.x, y: latestComponent.y }
      });
      for (const key of ["z", "stackOrder"]) if (latestComponent[key] !== undefined) updatedInstance[key] = latestComponent[key];
      sheet._captureHistory?.();
      latestLayout.components[latestIndex] = updatedInstance;
      try {
        await sheet._writeLayouts(latestLayouts, active);
      } catch (error) {
        ui.notifications?.warn?.("A definição foi salva, mas a instância não pôde ser atualizada e foi preservada: " + error.message);
        return true;
      }
      sheet._currentLayout = latestLayout;
      await sheet.render({ force: true });
      ui.notifications?.info?.("Definição atualizada para a versão " + updatedDefinition.version + ".");
      return true;
    },
    updateInstances: async (resource, definition) => {
      if (sheet.rendered !== true || resource?.reference?.collection !== "components") return false;
      const layouts = await sheet._readLayouts();
      const preview = planLibraryDefinitionUpdate(definition, layouts);
      if (!preview.available.length) {
        if (preview.requiresReview.length) ui.notifications?.warn?.("Há instâncias antigas sem snapshot de origem; elas precisam de revisão manual.");
        return false;
      }
      const confirm = foundry.applications.api.DialogV2.confirm;
      const accepted = await confirm({
        window: { title: "Atualizar instâncias deste Actor" },
        content: "<p>" + preview.available.length + " instância(s) vinculadas a esta definição podem receber os novos padrões.</p>" +
          (preview.requiresReview.length ? "<p>" + preview.requiresReview.length + " instância(s) antigas serão preservadas para revisão manual.</p>" : "") +
          "<p>Os valores sobrescritos manualmente e a posição das instâncias serão preservados.</p>",
        yes: { label: "Atualizar instâncias" },
        no: { label: "Cancelar" },
        rejectClose: false
      });
      if (!accepted) return false;
      const plan = planLibraryDefinitionUpdate(definition, layouts, {
        selectedInstanceKeys: preview.available.map(item => item.key)
      });
      if (!plan.updatedCount) return false;
      sheet._captureHistory?.();
      for (const [layoutId, updatedLayout] of Object.entries(plan.layouts)) {
        if (layouts[layoutId] && Array.isArray(updatedLayout?.components)) layouts[layoutId].components = updatedLayout.components;
      }
      await sheet._writeLayouts(layouts, sheet._activeLayoutId());
      sheet._currentLayout = layouts[sheet._activeLayoutId()];
      await sheet.render({ force: true });
      ui.notifications?.info?.(plan.updatedCount + " instância(s) atualizada(s) neste Actor.");
      if (plan.requiresReview.length) ui.notifications?.warn?.(plan.requiresReview.length + " instância(s) antiga(s) precisam de revisão manual.");
      return true;
    }
  };
}

/**
 * Event bindings for the NEXUS Actor Sheet.
 * Kept separate from the sheet class so the lifecycle facade stays focused.
 */
export function activateActorSheetListeners(sheet, html, dependencies) {
  const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);
  const { COMPONENTS, isVideoSource, isImageSource } = dependencies;

    const currentRoot = html?.[0];
    sheet._openUniversalLibrary = () => {
      const open = globalThis.game?.nexus?.library?.open;
      if (typeof open !== "function") return Promise.reject(new Error("A Biblioteca Universal ainda não está disponível."));
      return open(createActorSheetLibraryContext(sheet));
    };
    const openSheetLibraryContextMenu = (event, card, groupId = "") => {
      currentRoot._nexusSheetLibraryContextCleanup?.();
      const actions = [];
      if (card || groupId) {
        actions.push({
          label: "Salvar na Biblioteca…",
          action: async () => {
            try {
              const payload = createSheetLibraryDragPayload({
                layout: sheet._currentLayout,
                componentId: card?.dataset?.id ?? "",
                selectedGroupId: groupId || sheet._selectedGroupId || "",
                hierarchy: sheet._groupHierarchy,
                componentTypes: COMPONENTS
              });
              if (!payload) throw new Error("Não foi possível preparar este recurso para a Biblioteca.");
              const save = globalThis.game?.nexus?.library?.saveSheetResource;
              if (typeof save !== "function") throw new Error("O salvamento na Biblioteca não está disponível.");
              await save(payload);
            } catch (error) {
              globalThis.ui?.notifications?.warn?.("Não foi possível salvar na Biblioteca: " + String(error?.message ?? error));
            }
          }
        });
        actions.push({ separator: true });
      }
      actions.push(
        { label: "Editar layout", action: () => sheet._setMode("config") },
        { label: "Personalizar aparência", action: () => sheet._setMode("appearance") },
        { separator: true },
        { label: "Cancelar", action: () => {} }
      );
      currentRoot._nexusSheetLibraryContextCleanup = showUniversalContextMenu(event, actions, {
        ariaLabel: "Ações contextuais da ficha"
      });
    };
    if (currentRoot && !currentRoot.dataset.nexusSheetLibraryContextMenuBound) {
      currentRoot.dataset.nexusSheetLibraryContextMenuBound = "true";
      currentRoot.addEventListener("contextmenu", event => {
        const target = event.target instanceof Element ? event.target : event.target?.parentElement;
        const componentCard = target?.closest(".nexus-component[data-id]");
        if (componentCard && currentRoot.contains(componentCard)) {
          openSheetLibraryContextMenu(event, componentCard);
          return;
        }
        const group = target?.closest("[data-group-id], [data-group], .nexus-canvas-group, .nexus-group");
        if (group && currentRoot.contains(group)) {
          const groupId = String(group.dataset.groupId ?? group.dataset.group ?? group.dataset.id ?? "");
          if (groupId) openSheetLibraryContextMenu(event, null, groupId);
          return;
        }
        const canvas = target?.closest(".nexus-canvas");
        if (canvas && currentRoot.contains(canvas)) {
          openSheetLibraryContextMenu(event, null);
        }
      });
    }
    if (currentRoot && !currentRoot.dataset.nexusUniversalCardInteractionsBound) {
      currentRoot.dataset.nexusUniversalCardInteractionsBound = "true";
      currentRoot.addEventListener("click", async event => {
        const button = event.target?.closest?.("[data-universal-card-open]");
        if (!button || !currentRoot.contains(button)) return;
        event.preventDefault();
        event.stopPropagation();
        const component = sheet._currentLayout?.components?.find(item => String(item.id) === String(button.dataset.componentId));
        const card = normalizeUniversalCard(component?.universalCard);
        if (!card) {
          globalThis.ui?.notifications?.warn?.("A referência deste cartão não está mais disponível.");
          return;
        }
        try {
          const reference = card.reference;
          if (reference.providerId === "foundry-documents") {
            const document = await globalThis.game?.nexus?.documents?.resolve?.(reference);
            if (!document) throw new Error("O documento não está disponível.");
            if (document.documentName === "Scene" && typeof document.view === "function") await document.view();
            else if (document.sheet?.render) await document.sheet.render({ force: true });
            else throw new Error("Este documento não possui uma ficha que possa ser aberta.");
            return;
          }
          const actions = globalThis.game?.nexus?.library?.getActions?.(reference) ?? [];
          const action = actions.find(item => ["open", "play", "preview"].includes(item.id));
          if (action) {
            await globalThis.game.nexus.library.executeAction(action.id, reference);
            return;
          }
          const resolved = await globalThis.game?.nexus?.library?.resolve?.(reference);
          if (resolved?.sheet?.render) {
            await resolved.sheet.render({ force: true });
            return;
          }
          globalThis.ui?.notifications?.info?.("Este conteúdo está referenciado. O provedor ainda não declarou uma ação de abertura para ele.");
        } catch (error) {
          globalThis.ui?.notifications?.warn?.("Não foi possível abrir o conteúdo: " + String(error?.message ?? error));
        }
      });
    }
    if (currentRoot && !currentRoot.dataset.nexusLibraryCanvasDropBound) {
      currentRoot.dataset.nexusLibraryCanvasDropBound = "true";
      const getCanvasTarget = event => {
        const target = event.target instanceof Element ? event.target : event.target?.parentElement;
        return target?.closest?.(".nexus-canvas") ?? null;
      };
      const parseNativeDocumentPayload = dataTransfer => {
        for (const mime of ["text/plain", "application/json"]) {
          const raw = dataTransfer?.getData?.(mime);
          if (!raw || raw.length > 16384) continue;
          try {
            const parsed = JSON.parse(raw);
            if (typeof parsed?.uuid === "string" && typeof parsed?.type === "string") return parsed;
          } catch {}
        }
        return null;
      };
      const updateDropPreview = (canvas, event, types) => {
        let preview = canvas.querySelector(".nexus-library-drop-preview");
        if (!preview) {
          preview = document.createElement("div");
          preview.className = "nexus-library-drop-preview";
          preview.setAttribute("aria-hidden", "true");
          canvas.append(preview);
        }
        const rect = canvas.getBoundingClientRect();
        preview.style.left = Math.max(0, event.clientX - rect.left) + "px";
        preview.style.top = Math.max(0, event.clientY - rect.top) + "px";
        preview.textContent = types.includes("application/x-nexus-library-resource")
          ? "Soltar para inserir na ficha"
          : "Soltar documento aqui";
      };
      const removeDropPreview = canvas => canvas?.querySelector?.(".nexus-library-drop-preview")?.remove();
      currentRoot.addEventListener("dragover", event => {
        const canvas = getCanvasTarget(event);
        const types = Array.from(event.dataTransfer?.types ?? []);
        const hasLibraryPayload = types.includes("application/x-nexus-library-resource");
        const hasNativeDocumentPayload = !hasLibraryPayload && !!parseNativeDocumentPayload(event.dataTransfer);
        // Palette components also use text/plain, but their drop is owned by
        // canvas-interactions.js. Do not show a misleading document-drop overlay.
        if (!canvas || (!hasLibraryPayload && !hasNativeDocumentPayload)) return;
        event.preventDefault();
        if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
        canvas.classList.add("nexus-library-drop-target");
        updateDropPreview(canvas, event, types);
      });
      currentRoot.addEventListener("dragleave", event => {
        const canvas = getCanvasTarget(event);
        if (canvas && !canvas.contains(event.relatedTarget)) {
          canvas.classList.remove("nexus-library-drop-target");
          removeDropPreview(canvas);
        }
      });
      currentRoot.addEventListener("drop", async event => {
        const canvas = getCanvasTarget(event);
        if (!canvas) return;
        const types = Array.from(event.dataTransfer?.types ?? []);
        const hasLibraryPayload = types.includes("application/x-nexus-library-resource");
        const nativePayload = hasLibraryPayload ? null : parseNativeDocumentPayload(event.dataTransfer);
        if (!hasLibraryPayload && !nativePayload) return;
        const supportedDocumentNames = new Set(["Actor", "Item", "Scene", "JournalEntry", "Macro", "Playlist", "RollTable", "Cards"]);
        if (!hasLibraryPayload && nativePayload && !supportedDocumentNames.has(nativePayload.type)) {
          event.preventDefault();
          removeDropPreview(canvas);
          globalThis.ui?.notifications?.warn?.("Este tipo de documento não é compatível com a ficha.");
          return;
        }
        event.preventDefault();
        event.stopPropagation();
        canvas.classList.remove("nexus-library-drop-target");
        removeDropPreview(canvas);
        try {
          const rect = canvas.getBoundingClientRect();
          const layout = sheet._currentLayout ?? {};
          const scaleX = rect.width > 0 ? Number(layout.width || 800) / rect.width : 1;
          const scaleY = rect.height > 0 ? Number(layout.height || 800) / rect.height : 1;
          const basePosition = {
            x: Math.max(0, (event.clientX - rect.left) * scaleX),
            y: Math.max(0, (event.clientY - rect.top) * scaleY)
          };
          let entries = [];
          if (hasLibraryPayload) {
            const raw = event.dataTransfer.getData("application/x-nexus-library-resource");
            if (!raw || raw.length > 1048576) throw new Error("O arrasto excede o limite de 1 MB.");
            const payload = JSON.parse(raw);
            entries = Array.isArray(payload.resources) && payload.resources.length ? payload.resources : [payload];
          } else {
            const document = await globalThis.game?.nexus?.documents?.resolve?.({ uuid: nativePayload.uuid });
            if (!document || document.documentName !== nativePayload.type) throw new Error("O documento Foundry não corresponde ao UUID recebido.");
            const metadata = globalThis.game.nexus.documents.reference(document);
            entries = [{
              providerId: "foundry-documents", kind: "document", type: metadata.type,
              name: metadata.name, description: metadata.description, thumbnail: metadata.img,
              origin: metadata.origin, documentName: metadata.documentName, documentType: metadata.documentType,
              reference: {
                providerId: "foundry-documents", id: metadata.uuid, uuid: metadata.uuid,
                documentName: metadata.documentName, documentType: metadata.documentType, pack: metadata.pack
              },
              capabilities: ["resolve", "open", "reference"]
            }];
          }
          if (!Array.isArray(entries) || !entries.length || entries.length > 20) throw new Error("O arrasto não contém uma quantidade válida de conteúdos.");
          let insertedCount = 0;
          let rejectedCount = 0;
          const batchEntries = [];
          for (const [index, entry] of entries.entries()) {
            const documentName = String(entry?.documentName ?? entry?.reference?.documentName ?? "");
            if (documentName && !supportedDocumentNames.has(documentName)) {
              rejectedCount++;
              continue;
            }
            const position = { x: basePosition.x + index * 24, y: basePosition.y + index * 24 };
            if (entry?.providerId === "nexus-library" && entry.collection === "components" && typeof entry.entryId === "string") {
              if (await sheet._addSavedLibraryComponent(entry.entryId, {}, position)) insertedCount++;
              continue;
            }
            if (entry?.providerId === "nexus-library" && entry.collection === "groups" && typeof entry.entryId === "string") {
              if (await sheet._addSavedGroupToCanvas(entry.entryId, {}, position)) insertedCount++;
              continue;
            }
            const reference = entry?.reference ?? { providerId: entry?.providerId, id: entry?.entryId, collection: entry?.collection };
            if (reference.providerId === "nexus-library" && (reference.builtin === "asset" || reference.collection === "assets")) {
              const resolvedAsset = await globalThis.game?.nexus?.library?.resolve?.(reference, entry);
              const componentType = String(resolvedAsset?.type ?? resolvedAsset?.componentType ?? "");
              if (componentType && COMPONENTS[componentType]) {
                const inserted = await sheet._addComponent(componentType, {
                  format: resolvedAsset.format,
                  template: resolvedAsset.template ?? resolvedAsset.settings ?? {},
                  position
                });
                if (inserted) insertedCount++;
                else rejectedCount++;
                continue;
              }
            }
            let mediaPresentation = {};
            if (reference?.providerId === "nexus-library" && reference.collection === "media") {
              try {
                const resolved = await globalThis.game?.nexus?.library?.resolve?.(reference, entry);
                const source = String(resolved?.path ?? resolved?.url ?? resolved?.src ?? "").trim();
                if (isMediaSource(source)) {
                  const mediaType = isAudioSource(source) ? "audio" : isVideoSource(source) ? "video" : isImageSource(source) ? "image" : "";
                  mediaPresentation = {
                    mediaSource: source,
                    mediaType,
                    ...(mediaType === "image" && !entry.thumbnail ? { thumbnail: source } : {})
                  };
                }
              } catch (error) {
                console.warn("NEXUS | Não foi possível resolver a prévia de mídia do cartão universal.", error);
              }
            }
            const universalCard = createUniversalCardModel({ ...entry, ...mediaPresentation, reference });
            batchEntries.push({ type: "universal-card", options: { position, template: { universalCard } } });
          }
          if (batchEntries.length) {
            const batchResult = await sheet._addComponentsBatch(batchEntries);
            insertedCount += batchResult.ids.length;
            if (batchResult.failures.length) {
              globalThis.ui?.notifications?.warn?.(batchResult.failures.length + " conteúdo(s) não puderam ser inseridos.");
            }
          }
          if (!insertedCount) throw new Error("Nenhum conteúdo compatível pôde ser representado na ficha.");
          if (rejectedCount) globalThis.ui?.notifications?.warn?.(rejectedCount + " documento(s) não são compatíveis com a ficha.");
          if (insertedCount !== entries.length - rejectedCount) {
            globalThis.ui?.notifications?.warn?.("Alguns conteúdos compatíveis não puderam ser inseridos; os demais foram preservados.");
          }
        } catch (error) {
          console.error("NEXUS | Falha ao inserir conteúdo universal no Canvas.", error);
          globalThis.ui?.notifications?.warn?.("Não foi possível inserir o conteúdo no Canvas: " + String(error?.message ?? error));
        }
      });
    }
    html.find("[data-action]").on("click", async event => {
      const button = event.currentTarget, action = button.dataset.action;
      if (action === "mode") return sheet._setMode(button.dataset.mode);
      if (action === "add-component") {
        try { return await sheet._addComponent(button.dataset.type); }
        catch (error) {
          console.error("NEXUS | Falha ao adicionar componente", error);
          ui.notifications?.error?.("Não foi possível adicionar o componente. Consulte o console para detalhes.");
          return;
        }
      }
      if (action === "save-layout") return sheet._saveCanvas(html);
      if (action === "new-layout") return sheet._newLayout();
      if (action === "switch-layout") return sheet._switchLayout(button.dataset.layoutId);
      if (action === "select-all") return sheet._selectAll(html);
      if (action === "clear-selection") return sheet._setSelection(html, []);
      if (action === "group-selection") return sheet._groupSelection(html);
      if (action === "ungroup-selection") return sheet._ungroupSelection(html);
      if (action === "duplicate-selection") return sheet._duplicateComponents([...sheet._selectedIds ?? []]);
      if (action === "layer-front") return sheet._changeLayer("front");
      if (action === "layer-forward") return sheet._changeLayer("forward");
      if (action === "layer-backward") return sheet._changeLayer("backward");
      if (action === "layer-back") return sheet._changeLayer("back");
      if (action === "global-colors-default") return sheet._resetGlobalAppearance("colors");
      if (action === "global-fonts-default") return sheet._resetGlobalAppearance("fonts");
      if (action === "resource-adjust") return sheet._adjustResource(button.dataset.path, Number(button.dataset.delta));
      if (action === "component-roll") return sheet._rollComponent(button.dataset.componentId);
      if (action === "save-group-library") return sheet._saveSelectedGroupToLibrary();
      if (action === "save-library-component") return sheet._saveSelectedLibraryComponent();
    });
    activateActorSheetSkillListeners(sheet, html, dependencies);
    activateActorSheetResourceListeners(sheet, html, dependencies);
    html.find("[data-system-path]").on("change", event => sheet._updateSystemValue(event.currentTarget));
    html.find("[data-component-local-value]").on("change", async event => {
      const input = event.currentTarget;
      const componentId = input.dataset.componentId;
      if (!componentId) return;
      const layouts = await sheet._readLayouts(), active = sheet._activeLayoutId();
      const component = layouts[active]?.components?.find(item => item.id === componentId);
      if (!component) return;
      sheet._captureHistory();
      component.localValue = String(input.value ?? "").slice(0, 5000);
      await sheet._writeLayouts(layouts, active);
    });
    html.find("[data-config-component-code]").on("change", async event => {
      const input = event.currentTarget, id = input.dataset.componentId;
      const layouts = await sheet._readLayouts(), active = sheet._activeLayoutId();
      const component = layouts[active]?.components?.find(item => item.id === id);
      if (!component) return;
      sheet._captureHistory(); component.sheetCode = String(input.value ?? "").slice(0, 24);
      await sheet._writeLayouts(layouts, active);
    });
    html.find("[data-config-component-text]").on("change", async event => {
      const input = event.currentTarget, id = input.dataset.componentId;
      const layouts = await sheet._readLayouts(), active = sheet._activeLayoutId();
      const component = layouts[active]?.components?.find(item => item.id === id);
      if (!component) return;
      sheet._captureHistory(); component.text = String(input.value ?? "").slice(0, 500);
      await sheet._writeLayouts(layouts, active);
    });
    html.find("[data-table-cell]").on("change", async event => {
      const input = event.currentTarget, componentId = input.closest(".nexus-component")?.dataset.id, index = Number(input.dataset.tableCell);
      if (!componentId || !Number.isInteger(index) || index < 0) return;
      const layouts = await sheet._readLayouts(), active = sheet._activeLayoutId(), layout = layouts[active];
      const component = layout?.components?.find(item => item.id === componentId); if (!component) return;
      sheet._captureHistory(); component.cells ??= []; component.cells[index] = String(input.value).slice(0, 120);
      await sheet._writeLayouts(layouts, active);
    });
    html.find("[data-layout-select]").on("change", event => sheet._switchLayout(event.currentTarget.value));
    html.find("[data-layout-name]").on("change", event => sheet._updateLayoutName(event.currentTarget.value));
    const appWindow = html[0].closest(".application, .window-app");
    if (appWindow) { appWindow.classList.add("nexus-window"); applyScopedTheme(appWindow, sheet._currentLayout ?? {}, { base: false, windowTokens: true }); }
    // Canvas activation is owned by NexusActorSheet._onRender after media and bindings are refreshed.
    sheet._mountLayoutNavigation(html)
}
