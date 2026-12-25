import { validateGroupParent } from "../core/group-hierarchy.js";
import { serializeActorPropertyWrite } from "../core/actor-property-writes.js";
import { applyScopedTheme } from "../core/theme.js";
import { createSheetLibraryDragPayload } from "./library-sheet-drag-transfer.js";
import { getLibraryDropDimensions, getLibraryDropPreviewGeometry, getLibraryDropPosition, readLibraryDragPreview } from "../core/library-drop-preview.js";
import { createActorSheetLibraryContext } from "./actor-sheet-library-context.js";
import { createUniversalCardModel, normalizeUniversalCard } from "../core/universal-card-model.js";
import { isAudioSource } from "./actor-sheet-media.js";
import { showUniversalContextMenu } from "../core/context-menu.js";

import { activateActorPropertyValueListeners } from "./actor-property-value-listeners.js";
import { activateActorPropertyPickerListeners } from "./actor-property-picker-listeners.js";
import { activateActorAliasListeners } from "./actor-alias-listeners.js";
import { activateActorSheetSkillListeners } from "./actor-sheet-skill-listeners.js";
import { activateActorSheetResourceListeners } from "./actor-sheet-resource-listeners.js";
import { createActorSheetResourceValueEditor } from "./actor-sheet-resource-value-editor.js";
import { filterLayerEntries } from "./layer-filter.js";
import { validateSheetUIComponentCss } from "../core/design-custom-css.js";
import { normalizeSheetUIAppearance } from "../core/sheet-ui-components.js";
import { getSheetUIComponent } from "../core/sheet-ui-components.js";
import { SheetUIComponentEditorDraft } from "../core/sheet-ui-custom-view-editor.js";
import { refreshSheetUIInstanceStyles, renderSheetUIComponentCustomViewPreview } from "./actor-sheet-ui-runtime.js";


/**
 * Event bindings for the NEXUS Actor Sheet.
 * Kept separate from the sheet class so the lifecycle facade stays focused.
 */
export function activateActorSheetListeners(sheet, html, dependencies) {
  const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, character => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]);
  const { NEXUS_LIBRARY_CATALOG, THEME_PALETTES, NEXUS_SKILLS, collectPropertyPaths, getNexusRollAliasEntries, buildPropertyPickerCatalog, actorPropertyRuntime, renderPropertyPicker, getTriggeredActions, renderInteractionEditor, applyInteractionEditorChange, applyInteractionEditorCommand, getInteractionLibrary, saveInteractionToLibrary, deleteInteractionFromLibrary, getComponentInteractions, renderPropertyPresentationEditor, renderInteractionMediaPreview, COMPONENTS, resolveNexusBinding, normalizeNexusPropertyPath, clone, getPath, getResourceValuePaths, getNativePropertyDefinitions, getAliasDefinitions, safeAliasKey, clamp, isMediaSource, isVideoSource, isImageSource, getTokenImageSource, createSheetResourcePreview, fitSheetResourcePreview, updateSheetResourcePreview } = dependencies;

    const currentRoot = html?.[0];
    const renderGeneration = sheet._nexusRenderGeneration;
    const isCurrentSheetView = () => sheet.rendered === true
      && !!sheet.element?.isConnected
      && sheet._nexusRenderGeneration === renderGeneration;
    const renderSheetIfOpen = (options = { force: true }) => {
      if (!isCurrentSheetView()) return false;
      return sheet.render(options);
    };
    sheet._openUniversalLibrary = () => {
      const open = globalThis.game?.nexus?.library?.open;
      if (typeof open !== "function") return Promise.reject(new Error("A Biblioteca Universal ainda não está disponível."));
      return open(createActorSheetLibraryContext(sheet));
    };
    const openSheetLibraryContextMenu = (event, card, groupId = "") => {
      sheet._nexusSheetLibraryContextCleanup?.();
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
      sheet._nexusSheetLibraryContextCleanup = showUniversalContextMenu(event, actions, {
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
            else if (document.sheet?.render) await document.renderSheetIfOpen({ force: true });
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
            await resolved.renderSheetIfOpen({ force: true });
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
        const layout = sheet._currentLayout ?? {};
        const hasLibraryPayload = types.includes("application/x-nexus-library-resource");
        const dragPreview = hasLibraryPayload ? readLibraryDragPreview(event.dataTransfer) : null;
        const entry = dragPreview?.entry ?? null;
        const dimensions = getLibraryDropDimensions(entry, COMPONENTS);
        const geometry = getLibraryDropPreviewGeometry({
          canvasRect: rect,
          clientX: event.clientX,
          clientY: event.clientY,
          layoutWidth: Number(layout.width || 800),
          layoutHeight: Number(layout.height || 800),
          dimensions
        });
        preview.style.setProperty("width", geometry.width + "px", "important");
        preview.style.setProperty("height", geometry.height + "px", "important");
        preview.style.left = geometry.left + "px";
        preview.style.top = geometry.top + "px";
        preview.replaceChildren();

        const thumbnail = String(entry?.thumbnail ?? entry?.img ?? "");
        const hasThumbnail = /^(https?:|blob:|data:image\/(png|jpeg|gif|webp);)/i.test(thumbnail);
        preview.classList.toggle("has-thumbnail", hasThumbnail);
        if (hasThumbnail) {
          const image = document.createElement("img");
          image.src = thumbnail;
          image.alt = "";
          image.draggable = false;
          image.addEventListener("error", () => {
            image.remove();
            preview.classList.remove("has-thumbnail");
          }, { once: true });
          preview.append(image);
        }
        const label = document.createElement("strong");
        label.textContent = String(entry?.name ?? entry?.label ??
          (hasLibraryPayload ? "Recurso da Biblioteca" : "Documento do Foundry")) +
          (dragPreview?.count > 1 ? " (+" + (dragPreview.count - 1) + ")" : "");
        preview.append(label);
      };
      const removeDropPreview = canvas => canvas?.querySelector?.(".nexus-library-drop-preview")?.remove();
      currentRoot.addEventListener("dragover", event => {
        const canvas = getCanvasTarget(event);
        const types = Array.from(event.dataTransfer?.types ?? []);
        if (!canvas || !types.some(type => ["application/x-nexus-library-resource", "text/plain", "application/json"].includes(type))) return;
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
            const dropDimensions = getLibraryDropDimensions(entry, COMPONENTS);
            const position = getLibraryDropPosition({
              canvasRect: rect,
              clientX: event.clientX,
              clientY: event.clientY,
              layoutWidth: Number(layout.width || 800),
              layoutHeight: Number(layout.height || 800),
              dimensions: dropDimensions,
              index
            });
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
    const inspectorNamespace = `.nexusInspector${String(sheet.id).replace(/[^a-zA-Z0-9]/g, "")}`;
    sheet._nexusInspectorNamespace = inspectorNamespace;
    // Remove listeners from the previous render before registering the new delegated handlers.
    $(document).off(inspectorNamespace);
    $(document).on(`input${inspectorNamespace}`, ".nexus-behavior-editor [data-interaction-autogrow]", event => {
      const area=event.currentTarget;
      const lineHeight=Number.parseFloat(getComputedStyle(area).lineHeight)||18;
      const maxHeight=lineHeight*5+14;
      area.style.height="auto";
      const nextHeight=Math.min(area.scrollHeight,maxHeight);
      area.style.height=nextHeight+"px";
      area.style.overflowY=area.scrollHeight>maxHeight?"auto":"hidden";
    });
    $(document).on(`input${inspectorNamespace}`, "[data-interaction-media-input], [data-property-value], [data-inspector-media-input]", event => {
      const input = event.currentTarget;
      const preview = input.dataset.interactionMediaInput !== undefined
        ? (input.closest(".nexus-property-presentation-rule")?.querySelector("[data-interaction-media-preview]")
          ?? input.closest(".nexus-interaction-action-config")?.querySelector("[data-interaction-media-preview]"))
        : input.dataset.inspectorMediaInput !== undefined
          ? input.closest("label")?.nextElementSibling
          : input.closest(".nexus-property-value-field")?.nextElementSibling;
      if (preview) renderInteractionMediaPreview(preview, input.value);
    });
    const isSheetOwnedControl = input => currentRoot?.contains(input);
    // Remove detached property-option portals left by a previous ApplicationV2 render.
    document.querySelectorAll(`[data-nexus-property-owner="${sheet.id}"]`).forEach(list => {
      if (!list._nexusOwnerInspector?.isConnected) list.remove();
    });
    // A criação de grupos precisa sobreviver à movimentação dos painéis da ficha
    // para o portal flutuante. Um listener delegado no documento cobre tanto a
    // árvore original quanto controles portados, sem depender de handlers diretos.
    sheet._nexusCreateGroupClickCleanup?.();
    const createGroupClickHandler = async event => {
      const button = event.target?.closest?.('[data-action="create-empty-group"]');
      if (!button) return;
      const floatingOwner = button.closest?.("[data-nexus-floating-for]")?.dataset?.nexusFloatingFor;
      if (!currentRoot?.contains(button) && String(floatingOwner ?? "") !== String(sheet.id)) return;
      event.preventDefault();
      event.stopPropagation();
      try {
        button.disabled = true;
        await sheet._createEmptyGroup();
        button.closest?.("details")?.removeAttribute("open");
      } catch (error) {
        console.error("NEXUS | Falha ao criar grupo no Canvas.", error);
        ui.notifications?.error?.("Não foi possível criar o grupo. Consulte o console para detalhes.");
      } finally {
        if (button.isConnected) button.disabled = false;
      }
    };
    document.addEventListener("click", createGroupClickHandler, true);
    sheet._nexusCreateGroupClickCleanup = () => document.removeEventListener("click", createGroupClickHandler, true);

    html.find("[data-action]").on("click", async event => {
      const button = event.currentTarget, action = button.dataset.action;
      if (action === "mode") return sheet._setMode(button.dataset.mode);
      if (action === "add-component") {
        try {
          const result = await sheet._addComponent(button.dataset.type);
          button.closest?.("details")?.removeAttribute("open");
          return result;
        }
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
      const history = sheet._captureHistory();
      component.localValue = String(input.value ?? "").slice(0, 5000);
      await sheet._writeLayouts(layouts, active, { history });
    });
    activateActorPropertyValueListeners(sheet, inspectorNamespace, isSheetOwnedControl, dependencies);
    html.find("[data-config-system-path]").on("change", event => { const input = event.currentTarget; input.dataset.systemPath = input.dataset.configSystemPath; sheet._updateSystemValue(input); });
    html.find("[data-config-component-code]").on("change", async event => {
      const input = event.currentTarget, id = input.dataset.componentId;
      const layouts = await sheet._readLayouts(), active = sheet._activeLayoutId();
      const component = layouts[active]?.components?.find(item => item.id === id);
      if (!component) return;
      const history = sheet._captureHistory(); component.sheetCode = String(input.value ?? "").slice(0, 24);
      await sheet._writeLayouts(layouts, active, { history });
    });
    html.find("[data-config-component-text]").on("change", async event => {
      const input = event.currentTarget, id = input.dataset.componentId;
      const layouts = await sheet._readLayouts(), active = sheet._activeLayoutId();
      const component = layouts[active]?.components?.find(item => item.id === id);
      if (!component) return;
      const history = sheet._captureHistory(); component.text = String(input.value ?? "").slice(0, 500);
      await sheet._writeLayouts(layouts, active, { history });
    });
    sheet._nexusSheetLibraryContextCleanup?.();
    sheet._nexusSheetLibraryContextCleanup = null;
    sheet._nexusPendingResourceValueSavesCleanup?.();
    const resourceValueEditor = createActorSheetResourceValueEditor({
      persist: async ({ id, path, value }) => serializeActorPropertyWrite(sheet.actor, async () => {
        const layouts = await sheet._readLayouts();
        const active = sheet._activeLayoutId();
        const component = layouts[active]?.components?.find(item => item.id === id);
        if (!component) return;
        const paths = getResourceValuePaths(component);
        const currentPath = String(paths.current ?? "").replace(/^system\./, "");
        const maximumPath = String(paths.max ?? "").replace(/^system\./, "");
        if (path !== currentPath && path !== maximumPath) return;
        await sheet.actor.update({ [`system.${path}`]: value }, { render: false });
        sheet._refreshBoundComponentsSafely({ [`system.${path}`]: value });
      }),
      preview: ({ path, value }) => sheet._refreshBoundComponentsSafely(null, { [path]: value }),
      rollback: () => sheet._refreshBoundComponentsSafely()
    });
    sheet._nexusPendingResourceValueSavesCleanup = () => resourceValueEditor.dispose();
    const scheduleResourceValueSave = input => {
      if (!isSheetOwnedControl(input)) return;
      const id = getInspectorComponentId();
      const component = sheet._currentLayout?.components?.find(item => item.id === id);
      if (!component) return;
      const paths = getResourceValuePaths(component);
      const rawPath = input.hasAttribute("data-config-current-value") ? paths.current : paths.max;
      const path = String(rawPath ?? "").replace(/^system\./, "");
      if (!/^[a-zA-Z0-9_-]+(?:\.[a-zA-Z0-9_-]+)*$/.test(path)
        || path.split(".").some(part => ["__proto__", "prototype", "constructor"].includes(part))) return;
      const rawValue = String(input.value ?? "").trim();
      if (rawValue !== "" && !Number.isFinite(Number(rawValue))) return;
      resourceValueEditor.schedule(input, {
        id,
        path,
        value: rawValue === "" ? 0 : Number(rawValue)
      });
    };
    $(document).on(`input${inspectorNamespace}`, "[data-config-current-value], [data-config-max-value]", event => {
      scheduleResourceValueSave(event.currentTarget);
    });
    $(document).on(`change${inspectorNamespace}`, "[data-config-current-value], [data-config-max-value]", event => {
      const input = event.currentTarget;
      if (!isSheetOwnedControl(input)) return;
      scheduleResourceValueSave(input);
      void resourceValueEditor.flush(input);
    });
    $(document).on(`focusout${inspectorNamespace}`, "[data-config-current-value], [data-config-max-value]", event => {
      const input = event.currentTarget;
      if (isSheetOwnedControl(input)) void resourceValueEditor.flush(input);
    });
    activateActorAliasListeners(sheet, html, dependencies);
    html.find("[data-table-cell]").on("change", async event => {
      const input = event.currentTarget, componentId = input.closest(".nexus-component")?.dataset.id, index = Number(input.dataset.tableCell);
      if (!componentId || !Number.isInteger(index) || index < 0) return;
      const layouts = await sheet._readLayouts(), active = sheet._activeLayoutId(), layout = layouts[active];
      const component = layout?.components?.find(item => item.id === componentId); if (!component) return;
      const history = sheet._captureHistory(); component.cells ??= []; component.cells[index] = String(input.value).slice(0, 120);
      await sheet._writeLayouts(layouts, active, { history });
    });
    html.find("[data-layout-select]").on("change", event => sheet._switchLayout(event.currentTarget.value));
    html.find("[data-layout-name]").on("change", event => sheet._updateLayoutName(event.currentTarget.value));
    html.find("[data-open-nexus-library]").on("click", event => {
      event.preventDefault();
      const open = game.nexus?.library?.open;
      if (typeof open !== "function") {
        ui.notifications?.warn?.("A Biblioteca Universal ainda não está disponível.");
        return;
      }
      void open(createActorSheetLibraryContext(sheet)).catch(error => {
        console.error("NEXUS | Falha ao abrir a Biblioteca Universal.", error);
        ui.notifications?.error?.("Não foi possível abrir a Biblioteca Universal.");
      });
    });
    html.find("[data-layout-setting]").on("change", event => sheet._updateLayoutSetting(event.currentTarget));
    html.find("[data-global-typography]").on("change", event => sheet._updateGlobalTypography(event.currentTarget));
    html.find("[data-inspector-tab]").on("click", event => {
      const tab = event.currentTarget.dataset.inspectorTab;
      const inspector = event.currentTarget.closest(".nexus-component-inspector");
      if (!inspector || !["card", "appearance", "advanced"].includes(tab)) return;
      sheet._componentInspectorTab = tab;
      inspector.querySelectorAll("[data-inspector-tab]").forEach(button => {
        const active = button.dataset.inspectorTab === tab;
        button.classList.toggle("active", active);
        button.setAttribute("aria-selected", String(active));
        button.tabIndex = active ? 0 : -1;
      });
      inspector.querySelectorAll("[data-inspector-tab-panel]").forEach(panel => {
        const active = panel.dataset.inspectorTabPanel === tab;
        panel.hidden = !active;
        panel.classList.toggle("active", active);
      });
    });
    html.find("[data-inspector-tabs]").on("keydown", event => {
      const key = event.key;
      if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(key)) return;
      const tabs = [...event.currentTarget.querySelectorAll('[role="tab"]:not([disabled])')];
      if (!tabs.length) return;
      const currentIndex = tabs.indexOf(event.target.closest('[role="tab"]'));
      if (currentIndex < 0) return;
      event.preventDefault();
      const nextIndex = key === "Home" ? 0
        : key === "End" ? tabs.length - 1
          : (currentIndex + (key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
      tabs[nextIndex].focus();
      tabs[nextIndex].click();
    });
    html.find("[data-layer-visibility]").on("click", event => { event.preventDefault(); event.stopPropagation(); const [kind,id] = event.currentTarget.dataset.layerVisibility.split(":"); sheet._toggleLayerState(kind,id,"hidden"); });
    html.find("[data-layer-lock]").on("click", event => { event.preventDefault(); event.stopPropagation(); const [kind,id] = event.currentTarget.dataset.layerLock.split(":"); sheet._toggleLayerState(kind,id,"locked"); });
    const layerPanelRoot = sheet._nexusPanelWindows?.get("layers")?.panel ?? html[0];
    const layerList = layerPanelRoot?.querySelector(".nexus-layer-list");
    const layerSearch = layerPanelRoot?.querySelector("[data-layer-search]");
    if (layerList && layerSearch && !layerSearch.dataset.layerSearchBound) {
      layerSearch.dataset.layerSearchBound = "true";
      const applyLayerSearch = () => {
        const folders = [...layerList.querySelectorAll(".nexus-layer-folder")];
        const entries = folders.map(folder => {
          const row = folder.querySelector("[data-layer-node-id]");
          return {
            id: String(row?.dataset.layerNodeId ?? ""),
            label: String(folder.querySelector(".nexus-layer-name")?.textContent ?? ""),
            depth: Number(folder.dataset.layerDepth) || 0,
            kind: String(row?.dataset.layerNodeType ?? "")
          };
        });
        const result = filterLayerEntries(entries, layerSearch.value);
        const searching = Boolean(String(layerSearch.value ?? "").trim());
        const collapsedAncestors = [];
        folders.forEach((folder, index) => {
          const entry = entries[index];
          const depth = Math.max(0, Number(entry.depth) || 0);
          collapsedAncestors.length = depth;
          const hiddenByCollapsedAncestor = collapsedAncestors.some(Boolean);
          const id = entry.id;
          folder.hidden = !result.visibleIds.has(id) || (!searching && hiddenByCollapsedAncestor);
          if (entry.kind === "group" && id) {
            const collapsed = Boolean(sheet._collapsedLayerGroups?.has(id));
            const temporarilyExpanded = searching && result.visibleIds.has(id) && !result.matchingIds.has(id);
            const groupButton = folder.querySelector("[data-layer-group]");
            if (groupButton) groupButton.setAttribute("aria-expanded", String(temporarilyExpanded || !collapsed));
            const disclosureIcon = folder.querySelector("[data-layer-disclosure] i");
            disclosureIcon?.classList.toggle("fa-chevron-right", collapsed && !temporarilyExpanded);
            disclosureIcon?.classList.toggle("fa-chevron-down", !collapsed || temporarilyExpanded);
            collapsedAncestors[depth] = collapsed;
          }
        });
        const empty = layerPanelRoot?.querySelector("[data-layer-empty]");
        if (empty) empty.hidden = result.matchingCount !== 0;
        const status = layerPanelRoot?.querySelector("[data-layer-search-status]");
        if (status) {
          status.hidden = !String(layerSearch.value ?? "").trim();
          status.textContent = result.matchingCount + " de " + result.totalCount + " itens correspondentes";
        }
      };
      layerSearch.addEventListener("input", applyLayerSearch);
      layerSearch.addEventListener("search", applyLayerSearch);
      layerSearch.addEventListener("keydown", event => {
        if (event.key === "Escape" && layerSearch.value) {
          layerSearch.value = "";
          applyLayerSearch();
          layerSearch.blur();
        }
      });
    }
    if (layerList && !layerList.dataset.canvasTreeDnD) {
      layerList.dataset.canvasTreeDnD = "true";
      let draggedNode = null;
      let dropPlacement = "";
      const clearDropTargets = () => layerList.querySelectorAll(".drop-before, .drop-after, .drop-inside").forEach(row => row.classList.remove("drop-before", "drop-after", "drop-inside"));
      const getNodeParent = (structure, ref) => {
        const key = structure?.parentByNode?.get(`${ref.type}:${ref.id}`) ?? "";
        return key.startsWith("group:") ? key.slice(6) : "";
      };
      const getSiblings = (structure, parentId) => parentId
        ? structure?.children?.get(parentId) ?? []
        : structure?.roots ?? [];
      layerList.addEventListener("dragstart", event => {
        const row = event.target.closest(".nexus-layer-row[data-layer-node-type][data-layer-node-id]");
        if (!row || !event.dataTransfer) return;
        draggedNode = { type: row.dataset.layerNodeType, id: row.dataset.layerNodeId };
        dropPlacement = "";
        event.dataTransfer.effectAllowed = "move";
        event.dataTransfer.setData("application/x-nexus-layer-node", JSON.stringify(draggedNode));
        event.dataTransfer.setData("text/plain", `${draggedNode.type}:${draggedNode.id}`);
        row.classList.add("is-dragging");
      });
      layerList.addEventListener("dragend", event => {
        event.target.closest(".nexus-layer-row")?.classList.remove("is-dragging");
        draggedNode = null;
        dropPlacement = "";
        clearDropTargets();
      });
      layerList.addEventListener("dragover", event => {
        if (!draggedNode) return;
        event.preventDefault();
        const row = event.target.closest(".nexus-layer-row");
        clearDropTargets();
        dropPlacement = "";
        if (row) {
          const rect = row.getBoundingClientRect();
          const ratio = rect.height > 0 ? (event.clientY - rect.top) / rect.height : 0.5;
          if (row.dataset.layerNodeType === "group" && ratio >= 0.25 && ratio <= 0.75) {
            dropPlacement = "inside";
          } else {
            dropPlacement = ratio < 0.5 ? "before" : "after";
          }
          row.classList.add(dropPlacement === "inside" ? "drop-inside" : `drop-${dropPlacement}`);
        }
        if (event.dataTransfer) event.dataTransfer.dropEffect = "move";
      });
      layerList.addEventListener("drop", async event => {
        if (!draggedNode) return;
        event.preventDefault();
        event.stopPropagation();
        const row = event.target.closest(".nexus-layer-row");
        const structure = sheet._canvasStructure;
        let destination = "", index;
        if (!row) {
          destination = "";
          index = structure?.roots?.length ?? 0;
        } else {
          const targetRef = { type: row.dataset.layerNodeType, id: row.dataset.layerNodeId };
          if (!targetRef.type || !targetRef.id ||
              (targetRef.type === draggedNode.type && targetRef.id === draggedNode.id)) {
            draggedNode = null;
            dropPlacement = "";
            clearDropTargets();
            return;
          }
          const placement = dropPlacement || (targetRef.type === "group" ? "inside" : "before");
          if (targetRef.type === "group" && placement === "inside") {
            destination = targetRef.id;
            index = structure?.children?.get(destination)?.length ?? 0;
          } else {
            destination = getNodeParent(structure, targetRef);
            const siblings = getSiblings(structure, destination);
            const anchorIndex = siblings.findIndex(item => item.type === targetRef.type && item.id === targetRef.id);
            if (anchorIndex < 0) {
              draggedNode = null;
              dropPlacement = "";
              clearDropTargets();
              return;
            }
            index = anchorIndex + (placement === "after" ? 1 : 0);
            const sourceParent = getNodeParent(structure, draggedNode);
            const sourceSiblings = getSiblings(structure, sourceParent);
            const sourceIndex = sourceSiblings.findIndex(item => item.type === draggedNode.type && item.id === draggedNode.id);
            if (sourceParent === destination && sourceIndex >= 0 && sourceIndex < index) index--;
          }
        }
        const node = draggedNode;
        draggedNode = null;
        dropPlacement = "";
        clearDropTargets();
        await sheet._moveCanvasNode?.(node, destination, index);
      });
    }
    if (layerList && !layerList.querySelector("[data-layer-parent-select]")) {
      const toolbar = document.createElement("div");
      toolbar.className = "nexus-layer-commands";
      toolbar.innerHTML = `
        <label class="nexus-layer-destination">
          <span>Mover seleção para</span>
          <select data-layer-parent-select aria-label="Grupo de destino">
            <option value="">Canvas (raiz)</option>
          </select>
        </label>
        <div class="nexus-layer-command-buttons">
          <button type="button" data-layer-command="move" title="Mover para o grupo escolhido">Mover</button>
          <button type="button" data-layer-command="raise" title="Trazer para frente">↑</button>
          <button type="button" data-layer-command="lower" title="Enviar para trás">↓</button>
        </div>`;
      layerList.before(toolbar);
      const destination = toolbar.querySelector("[data-layer-parent-select]");
      const refreshDestinations = () => {
        const current = destination.value;
        const groups = sheet._currentLayout?.groups ?? [];
        const selectedGroupId = sheet._selectedGroupId;
        const hierarchy = sheet._groupHierarchy;
        const excluded = new Set();
        for (const id of sheet._selectedIds ?? []) {
          const groupId = hierarchy?.componentOwner?.get(String(id));
          if (groupId) excluded.add(groupId);
        }
        if (selectedGroupId) {
          excluded.add(selectedGroupId);
          for (const id of hierarchy?.descendants?.get(String(selectedGroupId)) ?? []) {
            const nested = hierarchy?.componentOwner?.get(String(id));
            if (nested) excluded.add(nested);
          }
          let changed = true;
          while (changed) { changed = false; for (const group of groups) if (excluded.has(String(group.parentGroupId)) && !excluded.has(String(group.id))) { excluded.add(String(group.id)); changed = true; } }
        }
        destination.replaceChildren(new Option("Canvas (raiz)", ""));
        const byParent = new Map();
        for (const group of groups) {
          const parent = String(group.parentGroupId ?? "");
          if (!byParent.has(parent)) byParent.set(parent, []);
          byParent.get(parent).push(group);
        }
        const append = (parentId, depth) => {
          for (const group of byParent.get(parentId) ?? []) {
            if (excluded.has(String(group.id))) continue;
            const option = new Option(`${"— ".repeat(depth)}${group.name || "Grupo"}`, String(group.id));
            destination.add(option);
            append(String(group.id), depth + 1);
          }
        };
        append("", 0);
        if ([...destination.options].some(option => option.value === current)) destination.value = current;
      };
      toolbar._refreshDestinations = refreshDestinations;
      refreshDestinations();
      toolbar.addEventListener("click", async event => {
        const button = event.target.closest("[data-layer-command]");
        if (!button) return;
        event.preventDefault();
        const selected = [...new Set([...(sheet._selectedGroupIds ?? []), ...(sheet._selectedIds ?? [])])];
        if (!selected.length) { ui.notifications?.info?.("Selecione um grupo ou componente na árvore."); return; }
        if (button.dataset.layerCommand === "move") {
          await sheet._setLayerParent(selected, destination.value);
        } else if (button.dataset.layerCommand === "raise") {
          await sheet._changeLayer("front");
        } else if (button.dataset.layerCommand === "lower") {
          await sheet._changeLayer("back");
        }
      });
    }
    html.find("[data-layer-group]").on("click", event => {
      if(event.target.closest("[data-layer-disclosure]")){
        event.preventDefault();event.stopPropagation();
        const id=event.currentTarget.dataset.layerGroup, folder=event.currentTarget.closest(".nexus-layer-folder");
        sheet._collapsedLayerGroups??=new Set();
        if(sheet._collapsedLayerGroups.has(id))sheet._collapsedLayerGroups.delete(id);else sheet._collapsedLayerGroups.add(id);
        const collapsed=sheet._collapsedLayerGroups.has(id), depth=Number(folder?.dataset.layerDepth)||0;
        event.currentTarget.setAttribute("aria-expanded", String(!collapsed));
        const icon=event.currentTarget.querySelector("[data-layer-disclosure] i");
        icon?.classList.toggle("fa-chevron-right", collapsed);
        icon?.classList.toggle("fa-chevron-down", !collapsed);
        let next=folder?.nextElementSibling;
        while(next){
          const nextDepth=Number(next.dataset.layerDepth)||0;
          if(nextDepth<=depth)break;
          next.hidden=collapsed;
          next=next.nextElementSibling;
        }
        if (layerSearch?.value) layerSearch.dispatchEvent(new Event("input", { bubbles: true }));
        return;
      }
      sheet._nexusInteractionActive = false;
      const group=(sheet._currentLayout?.groups??[]).find(g=>g.id===event.currentTarget.dataset.layerGroup);
      if (!group) return;
      const groupIds = sheet._groupHierarchy?.descendants.get(String(group.id)) ?? group.componentIds ?? [];
      if (event.ctrlKey || event.metaKey || event.shiftKey) {
        const nextGroups = new Set(sheet._selectedGroupIds ?? []);
        const groupId = String(group.id);
        const removing = nextGroups.has(groupId);
        removing ? nextGroups.delete(groupId) : nextGroups.add(groupId);
        const nextComponents = new Set(sheet._selectedIds ?? []);
        for (const id of groupIds) {
          if (!removing) nextComponents.add(String(id));
          else if (![...nextGroups].some(selectedId =>
            (sheet._groupHierarchy?.descendants.get(String(selectedId)) ?? []).includes(String(id))
          )) nextComponents.delete(String(id));
        }
        sheet._selectedGroupIds = nextGroups;
        sheet._setSelection(html, [...nextComponents]);
        return;
      }
      sheet._selectedGroupIds = new Set([String(group.id)]);
      sheet._setSelection(html, groupIds);
    });
    // Renomear pelo duplo clique no nome, sem abrir o editor de componentes.
    html.find(".nexus-layer-list").on("dblclick", ".nexus-layer-name", event => {
      event.preventDefault(); event.stopPropagation();
      const nameNode=event.currentTarget, row=nameNode.closest("[data-layer-group], [data-layer-select]");
      if(!row) return;
      const id=row.dataset.layerGroup || row.dataset.layerSelect;
      const kind=row.dataset.layerGroup ? "group" : "component";
      sheet._beginLayerRename(nameNode, kind, id);
    });
    html.find("[data-layer-select], [data-layer-group]").on("dblclick", event => {
      if (event.target.closest(".nexus-layer-name")) return;
      event.preventDefault();
      const row=event.currentTarget, groupId=row.dataset.layerGroup;
      if(groupId){const group=(sheet._currentLayout?.groups??[]).find(item=>item.id===groupId);sheet._selectedGroupId=groupId;sheet._setSelection(html,sheet._groupHierarchy?.descendants.get(String(groupId))??group?.componentIds??[]);}
      else sheet._setSelection(html,[row.dataset.layerSelect]);
      sheet._openFloatingPanel?.("component");
    });
    // Keep native drag-and-drop enabled; explicit move/order controls remain available as a touch-friendly alternative.
    const persistInteractionEditor = async (control, command = null, options = {}) => {
      const editor = control.closest("[data-interaction-editor], [data-property-presentation-editor]");
      const componentId = String(control.dataset.componentId || editor?.dataset.componentId || sheet._componentEditorTargetId || "").trim();
      const interactionId = control.dataset.interactionId || "";
      if (!componentId) {
        ui.notifications?.warn?.("Não foi possível identificar o componente deste editor. Selecione novamente o componente e tente outra vez.");
        return false;
      }
      let activeInteractionId = editor?.dataset.activeInteractionId || interactionId;
      const layouts = await sheet._readLayouts(), active = sheet._activeLayoutId();
      const component = layouts[active]?.components?.find(item => String(item.id) === componentId);
      if (!component) {
        ui.notifications?.warn?.("O componente associado a este editor não está mais disponível. Atualize a seleção antes de continuar.");
        return false;
      }
      const data = { interactionId, componentId, triggerIndex: control.dataset.triggerIndex, conditionIndex: control.dataset.conditionIndex, actionIndex: control.dataset.actionIndex, ruleIndex: control.dataset.ruleIndex, direction: control.dataset.direction, sourcePath: control.dataset.sourcePath };
      if (command === "save-flow") {
        const flow = getComponentInteractions(component).find(item => item.id === interactionId);
        if (!flow) return;
        await saveInteractionToLibrary(sheet.actor, flow);
        ui.notifications?.info?.("Fluxo salvo na Biblioteca.");
      } else if (command === "add-library-flow") {
        const template = getInteractionLibrary(sheet.actor).find(item => item.id === control.dataset.templateId);
        if (!template) { ui.notifications?.warn?.("Selecione um fluxo salvo na Biblioteca."); return; }
        applyInteractionEditorCommand(component, command, { ...data, template: template.flow });
      } else if (command === "clear-key") {
        applyInteractionEditorChange(component, { ...data, scope: "trigger", field: "key" }, "");
        applyInteractionEditorChange(component, { ...data, scope: "trigger", field: "modifiers" }, []);
      } else if (command) {
        const applied = applyInteractionEditorCommand(component, command, data);
        if (applied === false) {
          ui.notifications?.warn?.("A operação não pôde ser aplicada. Verifique se o fluxo ou elemento ainda existe.");
          return false;
        }
      } else applyInteractionEditorChange(component, { ...data, scope: control.dataset.interactionScope, field: control.dataset.interactionField }, control.type === "checkbox" ? control.checked : control.value);
      if (control.dataset.capturedModifiers !== undefined) applyInteractionEditorChange(component, { ...data, scope: "trigger", field: "modifiers" }, control.dataset.capturedModifiers ? control.dataset.capturedModifiers.split("+") : []);
      if (command === "add-flow" || command === "add-library-flow" || command === "duplicate-flow") {
        activeInteractionId = component.interactions?.at(-1)?.id ?? activeInteractionId;
        const expanded = new Set(String(editor?.dataset.expandedInteractionIds ?? "").split(",").filter(Boolean));
        if (activeInteractionId) expanded.add(activeInteractionId);
        if (editor) editor.dataset.expandedInteractionIds = [...expanded].join(",");
      }
      if (command === "remove-flow" && activeInteractionId === interactionId) activeInteractionId = component.interactions?.[0]?.id ?? "";
      if (command !== "save-flow") {
        const history = options.captureHistory !== false ? sheet._captureHistory() : null;
        await sheet._writeLayouts(layouts, active, { render: false, history });
        const liveComponent = sheet._currentLayout?.components?.find(item => item.id === componentId);
        if (liveComponent && Array.isArray(component.interactions)) liveComponent.interactions = structuredClone(component.interactions);
        if (liveComponent) {
          const node = sheet.element?.querySelector?.(`.nexus-component[data-id="${CSS.escape(componentId)}"]`);
          const hasClick = getTriggeredActions(liveComponent, "click", { actor: sheet.actor }).length > 0;
          const hasKeyboard = getComponentInteractions(liveComponent).some(flow => flow.enabled && flow.triggers.some(trigger => ["focus", "blur"].includes(trigger.event) || (["keyDown", "keyUp"].includes(trigger.event) && !!String(trigger.key ?? "").trim())) && flow.actions.some(action => action.enabled));
          const isInteractive = hasClick || hasKeyboard;
          if (node) {
            node.dataset.hasClickInteraction = String(hasClick);
            node.dataset.hasKeyboardInteraction = String(hasKeyboard);
            node.classList.toggle("is-actionable", hasClick);
            node.classList.toggle("is-rollable", hasClick);
            node.classList.toggle("is-keyboard-actionable", hasKeyboard);
            if (isInteractive) { node.tabIndex = 0; node.setAttribute("role", "button"); node.setAttribute("aria-label", "Executar interação do componente"); }
            else { node.removeAttribute("tabindex"); node.removeAttribute("role"); node.removeAttribute("aria-label"); }
          }
        }
      }
      if (control.dataset.interactionScope?.startsWith("propertyPresentation") || command?.includes("property-rule") || control.dataset.interactionScope?.startsWith("representation") || command?.includes("representation-rule")) {
        const liveComponent = sheet._currentLayout?.components?.find(item => item.id === componentId);
        if (liveComponent) { if (component.propertyPresentation) liveComponent.propertyPresentation = structuredClone(component.propertyPresentation); else if (component.representation) liveComponent.propertyPresentation = structuredClone(component.representation); }
        sheet._refreshBoundComponents?.();
      }
      const propertyEditor = control.closest("[data-property-presentation-editor]");
      if (propertyEditor && options.render !== false) {
        const scrollTop = propertyEditor.scrollTop;
        renderPropertyPresentationEditor(propertyEditor, component, component.dataPath ?? "");
        propertyEditor.dataset.componentId = componentId;
        propertyEditor.scrollTop = scrollTop;
        const next = [...propertyEditor.querySelectorAll("[data-interaction-field]")].find(item =>
          item.dataset.interactionScope === control.dataset.interactionScope &&
          item.dataset.interactionField === control.dataset.interactionField &&
          item.dataset.ruleIndex === control.dataset.ruleIndex
        );
        next?.focus({ preventScroll: true });
      }
      const behaviorEditor = options.render === false ? null : editor;
      if (behaviorEditor) {
        behaviorEditor.dataset.activeInteractionId = activeInteractionId;
        const scrollContainer = behaviorEditor.closest(".nexus-behavior-editor");
        const scrollTop = scrollContainer?.scrollTop ?? behaviorEditor.scrollTop;
        const focusData = { scope: control.dataset.interactionScope, field: control.dataset.interactionField, interactionId, triggerIndex: control.dataset.triggerIndex, conditionIndex: control.dataset.conditionIndex, actionIndex: control.dataset.actionIndex, selectionStart: typeof control.selectionStart === "number" ? control.selectionStart : null, selectionEnd: typeof control.selectionEnd === "number" ? control.selectionEnd : null, selectionDirection: control.selectionDirection ?? "none" };
        renderInteractionEditor(behaviorEditor, component, layouts[active]?.components ?? [], getInteractionLibrary(sheet.actor), sheet.actor);
        behaviorEditor.dataset.componentId = componentId;
        if (scrollContainer) scrollContainer.scrollTop = scrollTop;
        else behaviorEditor.scrollTop = scrollTop;
        const nextControl = [...behaviorEditor.querySelectorAll("[data-interaction-field]")].find(item =>
          item.dataset.interactionScope === focusData.scope &&
          item.dataset.interactionField === focusData.field &&
          item.dataset.interactionId === focusData.interactionId &&
          item.dataset.triggerIndex === focusData.triggerIndex &&
          item.dataset.conditionIndex === focusData.conditionIndex &&
          item.dataset.actionIndex === focusData.actionIndex
        );
        nextControl?.focus({ preventScroll: true });
        if(nextControl && focusData.selectionStart !== null && typeof nextControl.setSelectionRange === "function") nextControl.setSelectionRange(focusData.selectionStart, focusData.selectionEnd ?? focusData.selectionStart, focusData.selectionDirection);
      }
    };
    const setShortcutLabel=(button,label)=>{const node=button.querySelector(".nexus-interaction-keycap-label");if(node)node.textContent=label;else button.textContent=label;button.setAttribute("aria-label",label);};
    $(document).on(`keydown${inspectorNamespace}`, event => {
      const capture = document.querySelector(".nexus-interaction-trigger-row [data-interaction-action='capture-key'].is-capturing");
      if (!capture) return;
      if (event.key === "Escape") { capture.classList.remove("is-capturing"); setShortcutLabel(capture, capture.dataset.capturedKey ? [...String(capture.dataset.capturedModifiers||"").split("+").filter(Boolean).map(value=>({ctrl:"Ctrl",shift:"Shift",alt:"Alt",meta:"Meta"}[value]??value)), capture.dataset.capturedKey===" "?"Espaço":capture.dataset.capturedKey].join(" + ") : "Definir combinação…"); event.preventDefault(); return; }
      if (["Control","Shift","Alt","Meta"].includes(event.key)) return;
      event.preventDefault(); event.stopPropagation(); event.stopImmediatePropagation?.();
      const modifiers = [event.ctrlKey ? "ctrl" : null, event.shiftKey ? "shift" : null, event.altKey ? "alt" : null, event.metaKey ? "meta" : null].filter(Boolean);
      capture.dataset.capturedKey = event.key;
      capture.dataset.capturedModifiers = modifiers.join("+");
      capture.classList.remove("is-capturing");
      setShortcutLabel(capture, [...modifiers.map(value => ({ctrl:"Ctrl",shift:"Shift",alt:"Alt",meta:"Meta"}[value]??value)), event.key === " " ? "Espaço" : event.key].join(" + "));
      persistInteractionEditor(capture, null);
    });
    $(document).on(`click${inspectorNamespace}`, ".nexus-behavior-editor [data-interaction-action], .nexus-component-inspector [data-interaction-action]", async event => {
      event.preventDefault(); event.stopPropagation();
      const button=event.currentTarget;
      if(button.dataset.interactionAction==="capture-key"){
        const active=button.classList.contains("is-capturing");
        document.querySelectorAll(".nexus-interaction-trigger-row .is-capturing").forEach(item=>{item.classList.remove("is-capturing");setShortcutLabel(item,item.dataset.capturedKey?[...String(item.dataset.capturedModifiers||"").split("+").filter(Boolean).map(value=>({ctrl:"Ctrl",shift:"Shift",alt:"Alt",meta:"Meta"}[value]??value)),item.dataset.capturedKey===" "?"Espaço":item.dataset.capturedKey].join(" + "):"Definir combinação…");});
        if(!active){button.classList.add("is-capturing");button.textContent="Pressione uma tecla…";button.focus();}
        return;
      }
      if(button.dataset.interactionAction==="add-library-flow"){
        const select=button.parentElement?.querySelector("[data-interaction-library-select]");
        button.dataset.templateId=select?.value??"";
      }
      try {
        await persistInteractionEditor(button, button.dataset.interactionAction);
      } catch (error) {
        console.error("NEXUS | Falha ao atualizar o fluxo de interação.", error);
        ui.notifications?.warn?.("Não foi possível atualizar o fluxo. Consulte o console para detalhes.");
      }
    });
    $(document).on(`input${inspectorNamespace}`, "[data-property-presentation-editor] [data-interaction-scope^='propertyPresentation']", event => {
      const control = event.currentTarget;
      const componentId = control.dataset.componentId || control.closest("[data-property-presentation-editor]")?.dataset.componentId;
      const component = sheet._currentLayout?.components?.find(item => item.id === componentId);
      if (!component) return;
      // Histórico: capturado em `change`, junto da gravação (o snapshot lê o dado persistido, então o estado
      // anterior é o mesmo). Capturar a cada `input` deixava passo falso se o `change` não viesse ou a gravação falhasse.
      applyInteractionEditorChange(component, {
        scope: control.dataset.interactionScope,
        interactionId: control.dataset.interactionId || "",
        ruleIndex: control.dataset.ruleIndex,
        field: control.dataset.interactionField
      }, control.type === "checkbox" ? control.checked : control.value);
      sheet._refreshBoundComponents?.();
    });
    $(document).on(`change${inspectorNamespace}`, ".nexus-behavior-editor [data-interaction-field], .nexus-component-inspector [data-interaction-field], [data-property-presentation-editor] [data-interaction-scope^='propertyPresentation']", async event => {
      const control = event.currentTarget;
      event.stopPropagation();
      const isPresentationField = control.dataset.interactionScope?.startsWith("propertyPresentation");
      await persistInteractionEditor(control, null, { render: !isPresentationField });
    });
    const getTextStyleTarget = () => sheet._textStyleTarget === "heading" ? "heading" : "content";
    const getInspectorComponentId = () => {
      const selected = [...(sheet._selectedIds ?? [])];
      if (selected.length === 1) return selected[0];
      if (selected.length > 1) return null;
      return sheet._componentEditorTargetId ?? null;
    };
    const getInspectorComponent = element => {
      if (!element?.closest?.(".nexus-component-inspector")) return null;
      const id = getInspectorComponentId();
      return (sheet._currentLayout?.components ?? []).find(component => component.id === id) ?? null;
    };
    $(document).on(`click${inspectorNamespace}`, ".nexus-component-inspector [data-text-style-target]", event => {
      event.preventDefault(); sheet._textStyleTarget = event.currentTarget.dataset.textStyleTarget;
      const component = getInspectorComponent(event.currentTarget); sheet._syncTextToolbar(event.currentTarget.closest(".nexus-component-inspector"), component);
    });
    $(document).on(`click${inspectorNamespace}`, ".nexus-component-inspector [data-text-style-command]", async event => {
      event.preventDefault(); const button = event.currentTarget, component = getInspectorComponent(button); if (!component) return;
      const target = getTextStyleTarget(), style = component[target + "Style"] ?? {}, command = button.dataset.textStyleCommand;
      let key = "", value;
      if (command === "bold") { key = "fontWeight"; value = Number(style.fontWeight ?? 400) >= 600 ? "400" : "700"; }
      else if (command === "italic") { key = "fontStyle"; value = style.fontStyle === "italic" ? "normal" : "italic"; }
      else if (command === "underline") { key = "textDecoration"; value = style.textDecoration === "underline" ? "none" : "underline"; }
      else if (command.startsWith("align-")) { key = "textAlign"; value = command.slice(6); }
      else if (command === "transform") { key = "textTransform"; value = ({ none: "uppercase", uppercase: "lowercase", lowercase: "capitalize", capitalize: "none" })[style.textTransform ?? "none"]; }
      if (key) await sheet._setComponentTextStyle(component.id, target, key, value);
    });
    $(document).on(`click${inspectorNamespace}`, ".nexus-component-inspector [data-text-style-menu-toggle]", event => { event.preventDefault(); const menu = event.currentTarget.closest(".nexus-text-toolbar")?.querySelector("[data-text-style-font-menu]"); if (menu) menu.hidden = !menu.hidden; });
    $(document).on(`click${inspectorNamespace}`, ".nexus-component-inspector [data-text-style-font]", async event => {
      event.preventDefault(); const component = getInspectorComponent(event.currentTarget); if (!component) return;
      await sheet._setComponentTextStyle(component.id, getTextStyleTarget(), "fontFamily", event.currentTarget.dataset.textStyleFont);
      const menu = event.currentTarget.closest("[data-text-style-font-menu]"); if (menu) menu.hidden = true;
    });
    $(document).on(`click${inspectorNamespace}`, ".nexus-component-inspector [data-text-style-advanced-toggle]", event => { event.preventDefault(); const panel = event.currentTarget.closest(".nexus-text-tools")?.querySelector("[data-text-style-advanced]"); if (panel) panel.hidden = !panel.hidden; });
    $(document).on(`change${inspectorNamespace}`, ".nexus-component-inspector [data-text-style-size]", async event => { const component = getInspectorComponent(event.currentTarget); if (component) await sheet._setComponentTextStyle(component.id, getTextStyleTarget(), "fontSize", event.currentTarget.value); });
    $(document).on(`change${inspectorNamespace}`, ".nexus-component-inspector [data-text-style-color]", async event => { const component = getInspectorComponent(event.currentTarget); if (component) await sheet._setComponentTextStyle(component.id, getTextStyleTarget(), "color", event.currentTarget.value); });
    $(document).on(`change${inspectorNamespace}`, ".nexus-component-inspector [data-text-style-field]", async event => { const component = getInspectorComponent(event.currentTarget); if (component) await sheet._setComponentTextStyle(component.id, getTextStyleTarget(), event.currentTarget.dataset.textStyleField, event.currentTarget.value); });
    $(document).on(`change${inspectorNamespace}`, ".nexus-component-inspector [data-actor-portrait]", event => sheet._updateSystemValue(event.currentTarget));
    $(document).on(`click${inspectorNamespace}`, ".nexus-component-inspector [data-sync-token-portrait]", async event => {
      event.preventDefault();
      const id = getInspectorComponent(event.currentTarget)?.id;
      if (id) await sheet._syncActorPortraitFromToken(id);
    });
    activateActorPropertyPickerListeners(sheet, inspectorNamespace, { collectPropertyPaths, getNativePropertyDefinitions, getAliasDefinitions, safeAliasKey, getNexusRollAliasEntries, buildPropertyPickerCatalog, actorPropertyRuntime, renderPropertyPicker });
    const customViewDrafts = sheet._sheetUICustomViewDrafts ??= new Map();
    const getCustomViewEditor = element => element?.closest?.("[data-sheet-ui-custom-view-editor]");
    const getCustomViewDraft = element => {
      const component = getInspectorComponent(element);
      if (!component || getSheetUIComponent(component.type)?.renderer !== "catalog" || !getSheetUIComponent(component.type).slots.includes("control")) return null;
      let draft = customViewDrafts.get(component.id);
      if (!draft) {
        draft = new SheetUIComponentEditorDraft(component);
        customViewDrafts.set(component.id, draft);
      }
      return { component, draft };
    };
    const syncCustomViewEditor = (editor, component, draft, message = "") => {
      if (!editor || !component || !draft) return;
      const value = draft.value;
      const markup = editor.querySelector("[data-sheet-ui-custom-markup]");
      const enabled = editor.querySelector("[data-sheet-ui-custom-enabled]");
      if (markup && document.activeElement !== markup) markup.value = value.markup;
      if (enabled) enabled.checked = value.enabled;
      const validation = draft.validate(getSheetUIComponent(component.type));
      const interactionHelp = editor.querySelector("[data-sheet-ui-custom-interactions]");
      if (interactionHelp) {
        const flows = (Array.isArray(component.interactions) ? component.interactions : [])
          .filter(flow => flow && flow.enabled !== false && typeof flow.id === "string");
        interactionHelp.textContent = flows.length
          ? "Associe um botão a um fluxo com data-nexus-interaction=\"ID\": " + flows
            .map(flow => String(flow.name || "Sem nome").slice(0, 60) + " (" + flow.id + ")").join(" · ")
          : "Nenhum fluxo salvo neste componente. Crie um comportamento na aba Comportamentos para associá-lo a um botão.";
      }
      const status = editor.querySelector("[data-sheet-ui-custom-status]");
      if (status) {
        status.textContent = message || (validation.valid
          ? (draft.isDirty ? "Rascunho alterado · ainda não aplicado." : "HTML válido.")
          : validation.error);
        status.classList.toggle("is-invalid", !validation.valid);
      }
      const preview = editor.querySelector("[data-sheet-ui-custom-preview]");
      if (preview) {
        const node = validation.valid && value.enabled
          ? renderSheetUIComponentCustomViewPreview(sheet, {
              ...component,
              ui: { ...(component.ui ?? {}), customView: { ...value, schemaVersion: 1 } }
            })
          : null;
        preview.replaceChildren(...(node ? [node] : []));
        if (!node) {
          const empty = document.createElement("span");
          empty.className = "nexus-sheet-ui-custom-preview-empty";
          empty.textContent = value.enabled
            ? (validation.valid ? "Ative uma estrutura HTML para visualizar." : "A prévia aguarda um HTML válido.")
            : "Ative o HTML personalizado para visualizar.";
          preview.append(empty);
        }
      }
      for (const [action, disabled] of [
        ["undo", !draft.canUndo], ["redo", !draft.canRedo],
        ["apply", !draft.isDirty || !validation.valid]
      ]) {
        const button = editor.querySelector(`[data-sheet-ui-custom-action="${action}"]`);
        if (button) button.disabled = disabled;
      }
    };
    $(document).on(`input${inspectorNamespace} change${inspectorNamespace}`, ".nexus-component-inspector [data-sheet-ui-custom-markup], .nexus-component-inspector [data-sheet-ui-custom-enabled]", event => {
      const editor = getCustomViewEditor(event.currentTarget);
      const state = getCustomViewDraft(event.currentTarget);
      if (!editor || !state) return;
      const { component, draft } = state;
      if (event.currentTarget.matches("[data-sheet-ui-custom-markup]")) draft.update({ markup: event.currentTarget.value });
      else draft.update({ enabled: event.currentTarget.checked });
      syncCustomViewEditor(editor, component, draft);
    });
    $(document).on(`click${inspectorNamespace}`, ".nexus-component-inspector [data-sheet-ui-custom-action]", async event => {
      event.preventDefault();
      const button = event.currentTarget;
      const editor = getCustomViewEditor(button);
      const state = getCustomViewDraft(button);
      if (!editor || !state) return;
      const { component, draft } = state;
      const action = button.dataset.sheetUiCustomAction;
      if (action === "undo") draft.undo();
      else if (action === "redo") draft.redo();
      else if (action === "reset") draft.reset();
      else if (action === "validate") {
        const result = draft.validate(getSheetUIComponent(component.type));
        syncCustomViewEditor(editor, component, draft, result.valid ? "HTML válido. O rascunho ainda não foi aplicado." : result.error);
        return;
      } else if (action === "apply") {
        const validation = draft.validate(getSheetUIComponent(component.type));
        if (!validation.valid) {
          syncCustomViewEditor(editor, component, draft, validation.error);
          return;
        }
        const layouts = await sheet._readLayouts();
        const active = sheet._activeLayoutId();
        const target = layouts[active]?.components?.find(item => item.id === component.id);
        if (!target) return;
        const history = sheet._captureHistory();
        target.ui ??= { type: target.type, props: {}, value: null, appearance: { schemaVersion: 2, theme: "inherit", variant: "inherit", size: "inherit", customCss: "" } };
        target.ui.customView = {
          schemaVersion: 1,
          enabled: draft.value.enabled,
          markup: validation.markup
        };
        await sheet._writeLayouts(layouts, active, { history });
        customViewDrafts.delete(component.id);
        sheet._componentEditorTargetId = component.id;
        await renderSheetIfOpen({ force: true });
        return;
      }
      syncCustomViewEditor(editor, component, draft);
    });
    $(document).on(`input${inspectorNamespace}`, ".nexus-component-inspector [data-component-setting]", event => {
      const input = event.currentTarget;
      const panelWindow = input.closest(".nexus-panel-window");
      if (panelWindow && panelWindow.id !== `nexus-${sheet.id}-component`) return;
      const id = getInspectorComponent(input)?.id;
      const node = id ? sheet.element?.querySelector(`.nexus-component[data-id="${CSS.escape(id)}"]`) : null;
      if (!node) return;
      const key = input.dataset.componentSetting, value = input.value;
      if (key === "uiCustomCss") {
        const component = getInspectorComponent(input);
        const result = validateSheetUIComponentCss(component?.type, value);
        const error = input.closest("[data-sheet-ui-advanced-row]")?.querySelector("[data-sheet-ui-instance-css-error]");
        if (error) {
          error.textContent = result.valid
            ? "CSS válido · aplicado somente a esta instância."
            : result.error;
          error.classList.toggle("is-invalid", !result.valid);
        }
        if (result.valid && component) {
          component.ui ??= { type: component.type, props: {}, value: null, appearance: { schemaVersion: 2, theme: "inherit", variant: "inherit", size: "inherit", customCss: "" } };
          component.ui.appearance = normalizeSheetUIAppearance(component.ui.appearance);
          component.ui.appearance.customCss = result.css;
          refreshSheetUIInstanceStyles(sheet, currentRoot);
          const customViewEditor = panelWindow?.querySelector?.("[data-sheet-ui-custom-view-editor]")
            ?? sheet.element?.querySelector?.("[data-sheet-ui-custom-view-editor]");
          const customViewDraft = customViewDrafts.get(component.id);
          if (customViewEditor && customViewDraft) syncCustomViewEditor(customViewEditor, component, customViewDraft);
        }
        return;
      }
      const styles = { backgroundColor: "--nexus-component-bg", borderColor: "--nexus-component-border", fontSize: "--nexus-component-font-size", fontFamily: "--nexus-component-font-family", textAlign: "--nexus-component-text-align", fontWeight: "--nexus-component-font-weight", fontStyle: "--nexus-component-font-style", textTransform: "--nexus-component-text-transform", letterSpacing: "--nexus-component-letter-spacing", lineHeight: "--nexus-component-line-height" };
      if (styles[key]) node.style.setProperty(styles[key], key === "fontSize" || key === "letterSpacing" ? `${value}${key === "fontSize" ? "px" : "px"}` : value);
      if (key === "borderRadius") node.style.setProperty("--nexus-component-radius", `${value}px`);
      if (key === "opacity") node.style.setProperty("--nexus-component-opacity", `${value}%`);
      if (key === "labelPosition") node.dataset.labelPosition = value;
      if (key === "customLabel") { const heading = node.querySelector(".nexus-component-heading"); if (heading) heading.textContent = value; }
      if (key === "text" && node.dataset.type === "custom-card") { const content = node.querySelector(".nexus-custom-card-value"); if (content) content.textContent = value; }
    });
    $(document).on(`change${inspectorNamespace}`, ".nexus-component-inspector [data-component-setting]", async event => {
      const panelWindow = event.currentTarget.closest(".nexus-panel-window");
      if (panelWindow && panelWindow.id !== `nexus-${sheet.id}-component`) return;
      const input=event.currentTarget, key=input.dataset.componentSetting, id=getInspectorComponent(input)?.id;
      const shouldRestoreInputFocus = document.activeElement === input;
      if(!id) return;
      const drawer = sheet.element?.querySelector(".nexus-appearance-drawer");
      const drawerScroll = { top: drawer?.scrollTop ?? 0, left: drawer?.scrollLeft ?? 0 };
      const restoreEditorViewport = ({ focus = false, target: focusTarget = null } = {}) => {
        requestAnimationFrame(() => requestAnimationFrame(() => {
          const currentRoot = sheet.element ?? html[0];
          const currentDrawer = currentRoot?.querySelector?.(".nexus-appearance-drawer");
          if (currentDrawer) {
            currentDrawer.scrollTop = drawerScroll.top;
            currentDrawer.scrollLeft = drawerScroll.left;
          }
          if (focus && sheet._componentEditorTargetId === id) {
            const currentInput = focusTarget?.isConnected ? focusTarget
              : currentRoot?.querySelector?.(`[data-component-setting="${CSS.escape(key)}"][data-component-target-id="${CSS.escape(id)}"]`)
                ?? currentRoot?.querySelector?.(`[data-component-setting="${CSS.escape(key)}"]`);
            currentInput?.focus({ preventScroll: true });
          }
        }));
      };
      // O alvo de edição é persistente e independente do foco/seleção momentânea.
      sheet._componentEditorTargetId = id;
      const layouts=await sheet._readLayouts(), active=sheet._activeLayoutId(), layout=layouts[active];
      const component=layout?.components?.find(item=>item.id===id); if(!component) return;
      if (key === "actorName") {
        const name = String(input.value ?? "").trim().slice(0, 100);
        if (name) await serializeActorPropertyWrite(sheet.actor, () => sheet.actor.update({ name }));
        return;
      }
      if (key === "updateSource") { component.updateSource = !!input.checked; await sheet._writeLayouts(layouts,active); renderSheetIfOpen({force:true}); return; }
      if(key==="width") component.w=clamp(Number(input.value)||component.w,20,layout.width);
      else if(key==="height") component.h=clamp(Number(input.value)||component.h,20,layout.height);
      else if(key==="x") component.x=clamp(Number(input.value)||0,0,layout.width-component.w);
      else if(key==="y") component.y=clamp(Number(input.value)||0,0,layout.height-component.h);
      else if(key==="currentPath" || key==="maxPath") { const path=String(input.value).replace(/^system\./,"").trim(); if(!/^[a-zA-Z0-9_-]+(?:\.[a-zA-Z0-9_-]+)*$/.test(path) || path.split(".").some(part=>["__proto__","prototype","constructor"].includes(part))) return; component[key]=path; }
      else if(key==="binding") { component.binding=input.value; component.customBinding = input.value === "custom" ? (component.customBinding || "") : ""; }
      else if(key==="customBinding") { const path=String(input.value).replace(/^system\./, "").trim(); if(path && !/^[a-zA-Z0-9_-]+(?:\.[a-zA-Z0-9_-]+)*$/.test(path)) return; component.customBinding=path; }
      else if(key==="resourceLabel") component.resourceLabel=String(input.value).trim().slice(0,24) || "Recurso";
      else if (["sheetContent1", "sheetContent2"].includes(key)) component[key]=String(input.value).slice(0,120);
      else if (["sheetColor", "sheetTrackColor", "tokenFrameColor", "tokenBackgroundColor"].includes(key)) component[key]=input.value;
      else if (key === "tokenFrameMode") component.tokenFrameMode=input.value === "media" ? "media" : "solid";
      else if (key === "tokenFrameSource") { const source=String(input.value).trim().slice(0,2048); component.tokenFrameSource=isMediaSource(source)?source:""; }
      else if (key === "tokenImage") {
        const source=String(input.value ?? "").trim().slice(0,2048);
        const expression=source.match(/^\{\{\s*([^{}]+?)\s*\}\}$/);
        const wrappedUrl=source.match(/^\{\{\s*(https?:\/\/[^{}]+?)\s*\}\}$/i);
        const directSource=wrappedUrl?.[1] ?? source;
        const directMedia=isImageSource(directSource) || isVideoSource(directSource);
        const reference=expression?.[1] ?? source;
        const resolved=source && !directMedia ? resolveNexusBinding(sheet.actor,reference) : null;
        const resolvedValue=String(resolved?.value ?? "").trim();
        const validBinding=!!(resolved?.path || resolved?.alias) && (!resolvedValue || isImageSource(resolvedValue) || isVideoSource(resolvedValue));
        if (source && !directMedia && !validBinding) { ui.notifications?.warn?.("Não foi possível reconhecer a imagem. Informe uma imagem ou uma propriedade de imagem válida."); input.value=component.tokenImage??""; return; }
        if (source) component.tokenImage=directMedia ? directSource : `{{${resolved.path || reference}}}`; else delete component.tokenImage;
      }
      else if (key === "tokenOverlay") component.tokenOverlay=String(input.value).slice(0,24);
      else if (key === "tokenFrameWidth") component.tokenFrameWidth=clamp(Number(input.value)||0,0,16);
      else if (key === "tokenShape") component.tokenShape=["circle","rounded","square"].includes(input.value)?input.value:"circle";
      else if (key === "sheetOrientation") component.sheetOrientation=input.value === "vertical" ? "vertical" : "horizontal";
      else if (key === "previewCurrent") component.previewCurrent=Math.max(0, Number(input.value)||0);
      else if (key === "previewMax") component.previewMax=Math.max(1, Number(input.value)||1);
      else if(key==="backgroundColor" || key==="borderColor") component[key]=input.value;
      else if(key==="borderRadius") component.borderRadius=clamp(Number(input.value)||0,0,32);
      else if(key==="opacity") { const opacity=Number(input.value); component.opacity=clamp(Number.isFinite(opacity)?opacity:100,0,100); }
      else if(key==="fontSize") component.fontSize=clamp(Number(input.value)||13,7,48);
      else if(key==="imageFit") component.imageFit=["contain","cover"].includes(input.value)?input.value:"contain";
      else if(key==="imagePosition") component.imagePosition=["center","top","bottom","left","right"].includes(input.value)?input.value:"center";
      else if(key==="imageOpacity") { const opacity=Number(input.value); component.imageOpacity=clamp(Number.isFinite(opacity)?opacity:100,0,100); }
      else if(key==="actionPath") { const path=String(input.value??"").replace(/^system\./,"").trim(); if(path && (!/^[a-zA-Z0-9_-]+(?:\.[a-zA-Z0-9_-]+)*$/.test(path) || path.split(".").some(part=>["__proto__","prototype","constructor"].includes(part)))) return; component.actionPath=path; }
      else if(/^proficiencyLabel[0-3]$/.test(key)) { const index=Number(key.slice(-1)); component.proficiencyLabels ??= ["Nível 0","Nível 1","Nível 2","Nível 3"]; component.proficiencyLabels[index]=String(input.value??"").trim().slice(0,24)||("Nível " + index); }
      else if(key==="textAlign") component.textAlign=["left","center","right","justify"].includes(input.value)?input.value:"center";
      else if(key==="fontWeight") component.fontWeight=["400","500","600","700","800"].includes(String(input.value))?String(input.value):"400";
      else if(key==="fontStyle") component.fontStyle=input.value==="italic"?"italic":"normal";
      else if(key==="textTransform") component.textTransform=["none","uppercase","lowercase","capitalize"].includes(input.value)?input.value:"none";
      else if(key==="letterSpacing") component.letterSpacing=clamp(Number(input.value)||0,-2,12);
      else if(key==="lineHeight") component.lineHeight=clamp(Number(input.value)||1.35,0.8,2.4);
      else if(key==="fontFamily") component.fontFamily=["Inter","Arial","Georgia","Verdana","monospace"].includes(input.value)?input.value:"Inter";
      else if(key==="headingFontSize") { const size=String(input.value??"").trim(); if(size) component.headingFontSize=clamp(Number(size)||10,7,32); else delete component.headingFontSize; }
      else if(key==="headingFontFamily") { if(["Inter","Arial","Georgia","Verdana","monospace"].includes(input.value)) component.headingFontFamily=input.value; else delete component.headingFontFamily; }
      else if(key==="labelPosition") component.labelPosition=["top-left","top-center","side-left"].includes(input.value)?input.value:"top-left";
      else if(key==="format") { component.format=input.value; }
      else if(key==="attributePreset") {
        const presets = { for: ["Força", "attributes.for"], des: ["Destreza", "attributes.des"], sab: ["Sabedoria", "attributes.sab"], int: ["Inteligência", "attributes.int"], car: ["Carisma", "attributes.car"], von: ["Vontade", "attributes.von"] };
        component.attributePreset = input.value;
        if (presets[input.value]) { component.text = presets[input.value][0]; component.dataPath = presets[input.value][1]; }
      }
      else if(key==="actionType") component.actionType = ["roll","proficiency","resource-slider","toggle-component"].includes(input.value) ? input.value : "";
      else if(key==="actionTargetId") component.actionTargetId = String(input.value ?? "").trim().slice(0,100);
      else if(key==="rollFormula") component.rollFormula = String(input.value ?? "").trim().slice(0, 500);
      else if(key==="dataPath") {
        const rawPath=String(input.value ?? "").trim();
        const wrappedMedia=rawPath.match(/^\{\{\s*(https?:\/\/[^{}]+?)\s*\}\}$/i);
        const directMediaSource=["asset-image","token"].includes(component.type) && isMediaSource(wrappedMedia?.[1] ?? rawPath);
        const path=directMediaSource ? String(wrappedMedia?.[1] ?? rawPath).trim() : normalizeNexusPropertyPath(rawPath);
        const resolved=path && !directMediaSource ? resolveNexusBinding(sheet.actor,path) : null;
        const validPath=!!path && /^[a-zA-Z0-9_-]+(?:\.[a-zA-Z0-9_-]+)*$/.test(path);
        // Imagens e tokens aceitam URL/caminho de mídia direto ou uma propriedade do Actor.
        // Um alias personalizado pode não possuir caminho físico em Actor.system.
        if(rawPath && !directMediaSource && (!validPath || (!resolved?.path && !resolved?.alias))) return;
        component.dataPath=path;
        input.value=path;
        if(component.type==="resource-meter"){component.customBinding=path;component.binding="custom";}
      }
      else if(key==="customLabel") { const title=String(input.value).trim().slice(0,48); component.customLabel=title; if (["level","attribute"].includes(COMPONENTS[component.type]?.variant) || ["level","attribute"].includes(component.sheetVariant)) component.text=title; }
      else if(key==="showLabel") component.showLabel=!!input.checked;
      else if(key==="text") component.text=String(input.value).slice(0,500);
      else if(key==="rows") component.rows=clamp(Number(input.value)||3,1,20);
      else if(key==="columns") component.columns=clamp(Number(input.value)||3,1,12);
      else if(key==="placeholder") component.placeholder=String(input.value).slice(0,100);
      else if (key === "maxLength") {
        const requested = Number(input.value);
        component.maxLength = clamp(Number.isFinite(requested) ? Math.round(requested) : 256, 1, 5000);
      }
      else if (key === "readOnly") component.readOnly = input.checked === true;
      else if (["uiVariant", "uiSize", "uiCustomCss"].includes(key)) {
        component.ui ??= { type: component.type, props: {}, value: null, appearance: { schemaVersion: 2, theme: "inherit", variant: "inherit", size: "inherit", customCss: "" } };
        component.ui.appearance = normalizeSheetUIAppearance(component.ui.appearance);
        if (key === "uiVariant") component.ui.appearance.variant = ["inherit", "standard", "outlined", "filled", "soft", "ghost"].includes(input.value) ? input.value : "inherit";
        else if (key === "uiSize") component.ui.appearance.size = ["inherit", "small", "medium", "large"].includes(input.value) ? input.value : "inherit";
        else {
          const result = validateSheetUIComponentCss(component.type, input.value);
          const error = input.closest("[data-sheet-ui-advanced-row]")?.querySelector("[data-sheet-ui-instance-css-error]");
          if (!result.valid) {
            if (error) { error.textContent = result.error; error.classList.add("is-invalid"); }
            return;
          }
          component.ui.appearance.customCss = result.css;
          input.value = result.css;
          if (error) { error.textContent = "CSS válido · aplicado somente a esta instância."; error.classList.remove("is-invalid"); }
        }
      }
      else if (["uiPlaceholder","uiDescription","uiDisabled","uiOptions","uiHelper","uiText","uiMin","uiMax","uiStep","uiRows","uiSource","uiAlt","uiRequired","uiReadOnly","uiSelectable"].includes(key)) {
        component.ui ??= { type: component.type, props: {}, value: null, appearance: { schemaVersion: 2, theme: "inherit", variant: "inherit", size: "inherit", customCss: "" } };
        component.ui.appearance = normalizeSheetUIAppearance(component.ui.appearance);
        component.ui.props ??= {};
        if (key === "uiPlaceholder") component.ui.props.placeholder = String(input.value ?? "").slice(0, 120);
        else if (key === "uiDescription") component.ui.props.description = String(input.value ?? "").slice(0, 500);
        else if (key === "uiDisabled") component.ui.props.disabled = input.checked === true;
        else if (key === "uiHelper") component.ui.props.helperText = String(input.value ?? "").slice(0, 300);
        else if (key === "uiText") component.ui.props.text = String(input.value ?? "").slice(0, 2000);
        else if (key === "uiMin" || key === "uiMax" || key === "uiStep") component.ui.props[key === "uiMin" ? "min" : key === "uiMax" ? "max" : "step"] = Number(input.value);
        else if (key === "uiRows") component.ui.props.rows = clamp(Number(input.value) || 4, 2, 30);
        else if (key === "uiSource") component.ui.props.src = String(input.value ?? "").slice(0, 1000);
        else if (key === "uiAlt") component.ui.props.alt = String(input.value ?? "").slice(0, 240);
        else if (key === "uiRequired") component.ui.props.required = input.checked === true;
        else if (key === "uiReadOnly") component.ui.props.readOnly = input.checked === true;
        else if (key === "uiSelectable") component.ui.props.selectable = input.checked === true;
        else {
          component.ui.props.options = String(input.value ?? "").split(/\r?\n/)
            .map(line => line.trim()).filter(Boolean).slice(0, 100)
            .map((line, index) => {
              const separator = line.indexOf("=");
              const label = (separator < 0 ? line : line.slice(0, separator)).trim().slice(0, 120);
              const optionValue = (separator < 0 ? label : line.slice(separator + 1)).trim().slice(0, 120);
              return label && optionValue ? { id: String(index), label, value: optionValue, disabled: false } : null;
            }).filter(Boolean);
        }
      }
      const history = sheet._captureHistory();
      await sheet._writeLayouts(layouts,active,{ history });
      sheet._componentEditorTargetId = id;
      sheet._selectedIds = new Set([id]);
      restoreEditorViewport();
      if (["actionType","actionTargetId","rollFormula","actionPath","proficiencyLabel0","proficiencyLabel1","proficiencyLabel2","proficiencyLabel3","uiVariant","uiSize","uiCustomCss","uiPlaceholder","uiDescription","uiDisabled","uiOptions","uiHelper","uiText","uiMin","uiMax","uiStep","uiRows","uiSource","uiAlt","uiRequired","uiReadOnly","placeholder","maxLength","readOnly"].includes(key) || (key === "dataPath" && component.type !== "token") || key === "customLabel" || key === "showLabel" || (key === "text" && ["custom-card", "button", "checkbox", "switch", "combobox", "accordion", "typography", "alert", "card", "badge", "chip", "divider"].includes(component.type))) {
        await renderSheetIfOpen({ force: true });
        restoreEditorViewport();
        return;
      }
      const visualOnly = ["x","y","fontSize","fontFamily","textAlign","fontWeight","fontStyle","textTransform","letterSpacing","lineHeight","headingFontSize","headingFontFamily","labelPosition","currentPath","maxPath","backgroundColor","borderColor","borderRadius","opacity","sheetContent1","sheetContent2","sheetColor","sheetTrackColor","sheetOrientation","previewCurrent","previewMax","tokenImage","tokenFrameMode","tokenFrameSource","tokenFrameColor","tokenFrameWidth","tokenShape","tokenOverlay","tokenBackgroundColor","imageFit","imagePosition","imageOpacity"].includes(key) || (key === "dataPath" && component.type === "token") || (component.type === "sheet-attribute" && ["attributePreset","text","dataPath"].includes(key));
      if (visualOnly) {
        const node = html[0].querySelector(`.nexus-component[data-id="${id}"]`);
        if (node) {
          if (key === "x") node.style.left = `${component.x}px`;
          if (key === "y") node.style.top = `${component.y}px`;
          if (key === "backgroundColor") node.style.setProperty("--nexus-component-bg", component.backgroundColor);
          if (key === "borderColor") node.style.setProperty("--nexus-component-border", component.borderColor);
          if (key === "borderRadius") node.style.setProperty("--nexus-component-radius", `${component.borderRadius}px`);
          if (key === "opacity") node.style.setProperty("--nexus-component-opacity", `${component.opacity}%`);
          if (key === "fontSize") node.style.setProperty("--nexus-component-font-size", `${component.fontSize}px`);
          if (key === "fontFamily") node.style.setProperty("--nexus-component-font-family", component.fontFamily);
          if (key === "textAlign") node.style.setProperty("--nexus-component-text-align", component.textAlign);
          if (key === "fontWeight") node.style.setProperty("--nexus-component-font-weight", component.fontWeight);
          if (key === "fontStyle") node.style.setProperty("--nexus-component-font-style", component.fontStyle);
          if (key === "textTransform") node.style.setProperty("--nexus-component-text-transform", component.textTransform);
          if (key === "letterSpacing") node.style.setProperty("--nexus-component-letter-spacing", `${component.letterSpacing}px`);
          if (key === "lineHeight") node.style.setProperty("--nexus-component-line-height", component.lineHeight);
          if (key === "headingFontSize") { if (component.headingFontSize) node.style.setProperty("--nexus-component-heading-font-size", `${component.headingFontSize}px`); else node.style.removeProperty("--nexus-component-heading-font-size"); }
          if (key === "headingFontFamily") { if (component.headingFontFamily) node.style.setProperty("--nexus-component-heading-font-family", component.headingFontFamily); else node.style.removeProperty("--nexus-component-heading-font-family"); }
          if (key === "imageFit") node.querySelector(".nexus-asset-image")?.style.setProperty("object-fit", component.imageFit);
          if (key === "imagePosition") node.querySelector(".nexus-asset-image")?.style.setProperty("object-position", component.imagePosition);
          if (key === "imageOpacity") node.querySelector(".nexus-asset-image")?.style.setProperty("opacity", String(component.imageOpacity / 100));
          if (key === "labelPosition") node.dataset.labelPosition = component.labelPosition;
          if (key === "customLabel") { const heading=node.querySelector(".nexus-component-heading"); if(heading) heading.textContent=component.customLabel; }
        }
        const resourceSettings = { label:component.sheetContent1??"PV", icon:component.sheetContent2??"❤️", current:getPath(sheet.actor.system??{},component.currentPath??"resources.pv.value")??"—", max:getPath(sheet.actor.system??{},component.maxPath??"resources.pv.max")??"—", color:component.sheetColor??({PV:"#d94b4b",PM:"#3979d8",PE:"#39a86b"})[String(component.sheetCode??component.sheetContent1??"PV").toUpperCase()]??"#d94b4b", trackColor:component.sheetTrackColor??"#080d14", orientation:component.sheetOrientation??"horizontal" };
        if (component.type === "sheet-attribute") {
          const value = getPath(sheet.actor.system ?? {}, component.dataPath ?? "") ?? 0;
          if (node) { const small=node.querySelector("small"), strong=node.querySelector("strong"); if(small)small.textContent=String(component.text??"Atributo"); if(strong)strong.textContent=String(value); }
        }
        if (component.type === "token") {
          const editorPanel = sheet.element?.querySelector('[data-tool-panel="component"]') ?? html[0];
          const tokenRoots = [node?.querySelector(".nexus-token-subcanvas"), editorPanel?.querySelector("[data-token-preview]")].filter(Boolean);
          for (const tokenRoot of tokenRoots) {
            let image = tokenRoot.querySelector(".nexus-token-portrait");
            const frame = tokenRoot.querySelector(".nexus-token-frame");
            const overlay = tokenRoot.querySelector(".nexus-token-overlay");
            const imageSource = getTokenImageSource(sheet.actor, component, component.dataPath ? resolveNexusBinding(sheet.actor, component.dataPath).value : "");
            const videoImage = isVideoSource(imageSource);
            if (image && (videoImage !== (image.tagName === "VIDEO"))) {
              const replacement = document.createElement(videoImage ? "video" : "img");
              replacement.className = "nexus-token-portrait";
              if (videoImage) { replacement.autoplay = true; replacement.muted = true; replacement.loop = true; replacement.playsInline = true; }
              image.replaceWith(replacement); image = replacement;
            }
            if (image) { image.src = imageSource; if (image.tagName === "VIDEO") image.load(); }
            if (frame) {
              frame.style.borderColor = component.tokenFrameMode === "media" ? "transparent" : (component.tokenFrameColor ?? "#78b7e8");
              frame.style.borderWidth = `${clamp(Number(component.tokenFrameWidth ?? 3),0,16)}px`;
              frame.replaceChildren();
              if (component.tokenFrameMode === "media" && component.tokenFrameSource) {
                const frameVideo = isVideoSource(component.tokenFrameSource);
                const media = document.createElement(frameVideo ? "video" : "img");
                media.className = "nexus-token-frame-media"; media.src = component.tokenFrameSource;
                if (frameVideo) { media.autoplay = true; media.muted = true; media.loop = true; media.playsInline = true; }
                frame.append(media);
              }
            }
            tokenRoot.dataset.shape = component.tokenShape ?? "circle";
            tokenRoot.style.setProperty("--nexus-token-bg", component.tokenBackgroundColor ?? "#202e3e");
            if (overlay) { overlay.textContent = component.tokenOverlay ?? ""; overlay.hidden = !component.tokenOverlay; }
          }
        }
        if (component.type === "sheet-resource") {
          if (node) {
            updateSheetResourcePreview(node.querySelector(".nexus-sheet-resource-preview"), resourceSettings);
            const label=node.querySelector(".nexus-sheet-resource-label"), icon=node.querySelector(".nexus-sheet-resource-icon");
            const setNode=(target,value)=>{if(!target)return;target.replaceChildren();const text=String(value??"").trim();if(isImageSource(text)){const img=document.createElement("img");img.src=text;img.alt="";target.append(img);}else target.textContent=text;target.hidden=!text;};
            setNode(label,resourceSettings.label);setNode(icon,resourceSettings.icon);
            const resourceRoot=node.querySelector(".nexus-sheet-resource");
            if(resourceRoot){resourceRoot.style.setProperty("--nexus-resource-color",resourceSettings.color);resourceRoot.style.setProperty("--nexus-resource-track-color",resourceSettings.trackColor);resourceRoot.classList.toggle("is-vertical",resourceSettings.orientation==="vertical");}
          }
        }
      } else {
        // Keep the inspector window mounted. A full ActorSheet render replaces its
        // source DOM and can detach the floating editor while the user is typing.
        const liveNode = html[0].querySelector(`.nexus-component[data-id="${id}"]`);
        if (liveNode) {
          liveNode.style.width = `${component.w}px`;
          liveNode.style.height = `${component.h}px`;
          if (component.type === "sheet-resource") {
            const current = getPath(sheet.actor.system ?? {}, component.currentPath ?? "resources.pv.value") ?? "—";
            const maximum = getPath(sheet.actor.system ?? {}, component.maxPath ?? "resources.pv.max") ?? "—";
            const previewSettings = { label:component.sheetContent1 ?? "PV", icon:component.sheetContent2 ?? "❤️", current, max:maximum, color:component.sheetColor ?? ({PV:"#d94b4b",PM:"#3979d8",PE:"#39a86b"})[String(component.sheetCode??component.sheetContent1??"PV").toUpperCase()]??"#d94b4b", trackColor:component.sheetTrackColor ?? "#080d14", orientation:component.sheetOrientation ?? "horizontal" };
            updateSheetResourcePreview(liveNode.querySelector(".nexus-sheet-resource-preview"), previewSettings);
          } else if (component.type === "sheet-attribute") {
            const value = getPath(sheet.actor.system ?? {}, component.dataPath ?? "") ?? 0;
            const small = liveNode.querySelector("small"), strong = liveNode.querySelector("strong");
            if (small) small.textContent = component.text ?? "Atributo";
            if (strong) strong.textContent = String(value);
          } else if (key === "text") {
            const textNode = liveNode.querySelector(".nexus-component-content, .nexus-sheet-element");
            if (textNode && !textNode.querySelector("input,textarea")) textNode.textContent = component.text;
          }
        }
        sheet._componentEditorTargetId = id;
        sheet._selectedIds = new Set([id]);
      }
      if (key === "width" || key === "height") sheet._refreshBoundComponents?.();
    });
    html.find("[data-group-parent]").on("change", async event => {
      const parentId = String(event.currentTarget.value ?? "");
      const groupId = String(sheet._selectedGroupId ?? "");
      if (!groupId) return;
      const layouts = await sheet._readLayouts();
      const active = sheet._activeLayoutId();
      const layout = layouts[active];
      const groups = layout?.groups ?? [];
      const group = groups.find(item => String(item.id) === groupId);
      if (!group) return;
      if (!validateGroupParent(groups, groupId, parentId)) {
        ui.notifications?.warn?.("Esse destino criaria uma hierarquia inválida. Escolha outro grupo superior.");
        event.currentTarget.value = String(group.parentGroupId ?? "");
        return;
      }
      if (String(group.parentGroupId ?? "") === parentId) return;
      const history = sheet._captureHistory();
      group.parentGroupId = parentId;
      await sheet._writeLayouts(layouts, active, { history });
      sheet._selectedGroupId = groupId;
      sheet._selectedIds = new Set(sheet._groupHierarchy?.descendants.get(groupId) ?? []);
      renderSheetIfOpen({ force: true });
    });
    html.find("[data-group-setting]").on("change", async event => {
      const input=event.currentTarget,groupId=sheet._selectedGroupId;if(!groupId)return;
      const layouts=await sheet._readLayouts(),active=sheet._activeLayoutId(),layout=layouts[active],group=layout?.groups?.find(item=>item.id===groupId);if(!group)return;
      const history = sheet._captureHistory();const key=input.dataset.groupSetting,value=input.type==="checkbox"?input.checked:input.value;
      if(key==="name")group.name=String(value??"").trim().slice(0,48)||"Grupo";
      else if(key==="title")group.title=String(value??"").slice(0,48);
      else if(key==="kind"){group.kind=["folder","container","section"].includes(value)?value:"container";if(group.kind==="section"&&group.showHeader===undefined)group.showHeader=true;}
      else if(key==="layoutMode")group.layoutMode=["free","horizontal","vertical","grid"].includes(value)?value:"free";
      else if(key==="gap"||key==="padding")group[key]=clamp(Number(value)||0,0,120);
      else if(key==="columns")group.columns=clamp(Math.trunc(Number(value)||2),1,12);
      else if(key==="align")group.align=["start","center","end"].includes(value)?value:"start";
      else if(key==="showHeader")group.showHeader=value===true;
      else if(key==="borderRadius")group.borderRadius=clamp(Number(value)||0,0,32);
      else if(key==="backgroundColor"||key==="borderColor")group[key]=String(value);
      sheet._currentLayout=sheet._normalizeLayout(layout);layouts[active]=sheet._currentLayout;
      await sheet._writeLayouts(layouts,active, { history });renderSheetIfOpen({force:true});
    });
    html.find("[data-component-setting-reset]").on("click", async event => {
      const id = sheet._componentEditorTargetId ?? [...(sheet._selectedIds ?? [])][0]; if (!id) return;
      const key = event.currentTarget.dataset.componentSettingReset;
      const layouts = await sheet._readLayouts(), active = sheet._activeLayoutId(), component = layouts[active]?.components?.find(item => item.id === id); if (!component) return;
      const history = sheet._captureHistory(); delete component[key]; await sheet._writeLayouts(layouts, active, { history }); renderSheetIfOpen({ force: true });
    });
    html.find("[data-component-reset]").on("click", async event => {
      const id = getInspectorComponentId(); if (!id) return;
      const kind=event.currentTarget.dataset.componentReset;
      const layouts=await sheet._readLayouts(), active=sheet._activeLayoutId(), layout=layouts[active];
      const component=layout?.components?.find(item=>item.id===id); if(!component)return;
      const history = sheet._captureHistory();
      if(kind==="style") for(const key of ["backgroundColor","borderColor","borderRadius","opacity"]) delete component[key];
      if(kind==="typography") { delete component.fontSize; delete component.fontFamily; delete component.headingFontSize; delete component.headingFontFamily; delete component.contentStyle; delete component.headingStyle; delete component.labelPosition; }
      if(kind==="token") { delete component.tokenImage; delete component.tokenFallback; }
      if(kind==="resource") Object.assign(component,{sheetContent1:component.sheetCode??"PV",sheetContent2:({PV:"❤️",PM:"💧",PE:"⚡"})[String(component.sheetCode??"PV").toUpperCase()]??"✦",sheetColor:({PV:"#d94b4b",PM:"#3979d8",PE:"#39a86b",REC:"#8b9bad"})[String(component.sheetCode??"PV").toUpperCase()]??"#8b9bad",sheetTrackColor:"#080d14",sheetOrientation:"horizontal",previewCurrent:32,previewMax:40});
      if(kind==="attribute") { Object.assign(component,{text:"Força",dataPath:"attributes.for",attributePreset:"for"}); }
      await sheet._writeLayouts(layouts,active, { history }); sheet._currentLayout = layout;
      const componentNode = sheet.element?.querySelector(`.nexus-component[data-id="${CSS.escape(component.id)}"]`);
      if (componentNode && kind === "typography") {
        componentNode.style.setProperty("--nexus-component-font-size", `${layout.fontSize ?? 13}px`);
        componentNode.style.setProperty("--nexus-component-font-family", layout.fontFamily ?? "Inter");
        componentNode.style.removeProperty("--nexus-component-heading-font-size");
        componentNode.style.removeProperty("--nexus-component-heading-font-family");
        componentNode.dataset.labelPosition = "top-left";
        sheet._applyComponentTextStyles(componentNode, component);
      } else if (componentNode) renderSheetIfOpen({ force: true });
      const inspector = sheet.element?.querySelector('[data-tool-panel="component"] .nexus-component-inspector');
      if (inspector && kind === "typography") sheet._syncTextToolbar(inspector, component);
    });
    html.find("[data-group-reset]").on("click", async () => {
      const groupId=sheet._selectedGroupId;if(!groupId)return;
      const layouts=await sheet._readLayouts(),active=sheet._activeLayoutId(),group=layouts[active]?.groups?.find(item=>item.id===groupId);if(!group)return;
      const history = sheet._captureHistory(); delete group.backgroundColor; delete group.borderColor; delete group.borderRadius;
      await sheet._writeLayouts(layouts,active, { history }); renderSheetIfOpen({force:true});
    });
    const appWindow = html[0].closest(".application, .window-app");
    if (appWindow) { appWindow.classList.add("nexus-window"); applyScopedTheme(appWindow, sheet._currentLayout ?? {}, { base: false, windowTokens: true }); }
    sheet._activateCanvas(html);
    sheet._mountFloatingUI(html);
}
