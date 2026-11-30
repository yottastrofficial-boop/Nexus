const LIBRARY_RESOURCE_MIME = "application/x-nexus-library-resource";

export function parseFoundrySceneLibraryDrag(raw) {
  if (typeof raw !== "string" || !raw || raw.length > 16384) {
    throw new Error("O conteúdo arrastado está vazio ou excede o limite permitido.");
  }
  let payload;
  try { payload = JSON.parse(raw); }
  catch { throw new Error("O conteúdo arrastado não é um pacote NEXUS válido."); }

  const resources = Array.isArray(payload?.resources) ? payload.resources : [payload];
  if (resources.length !== 1) {
    throw new Error("Arraste uma cena por vez para a aba Cenas do Foundry.");
  }
  const resource = resources[0];
  if (resource?.providerId !== "foundry-documents") return null;
  const reference = resource.reference ?? {};
  const documentName = String(reference.documentName ?? resource.documentName ?? "");
  if (documentName !== "Scene") {
    throw new Error("Este destino aceita cenas. O tipo recebido foi: " + (documentName || "desconhecido") + ".");
  }
  const uuid = String(reference.uuid ?? reference.id ?? "").trim();
  if (!uuid || uuid.length > 512) throw new Error("A referência UUID da cena é inválida.");
  return Object.freeze({ uuid, documentName, name: String(resource.name ?? "Cena").slice(0, 160) });
}

export async function importFoundrySceneToWorld({ uuid, gameRef, documentBridge }) {
  if (!gameRef?.scenes || !documentBridge?.resolve) {
    throw new Error("A coleção de cenas ou o serviço de documentos do Foundry não está disponível.");
  }
  const source = await documentBridge.resolve({ uuid });
  if (source?.documentName !== "Scene") {
    throw new Error("O UUID não aponta para uma cena acessível.");
  }

  if (source.pack) {
    const pack = gameRef.packs?.get?.(String(source.pack));
    if (!pack || pack.documentName !== "Scene" || typeof gameRef.scenes.importFromCompendium !== "function") {
      throw new Error("O compêndio de origem não está disponível para importar esta cena.");
    }
    const imported = await gameRef.scenes.importFromCompendium(pack, source.id);
    if (!imported) throw new Error("O Foundry não concluiu a importação da cena.");
    return imported;
  }

  const SceneClass = gameRef.scenes.documentClass ?? source.constructor;
  if (typeof SceneClass?.create !== "function" || typeof source.toObject !== "function") {
    throw new Error("A API de criação de cenas do Foundry não está disponível.");
  }
  const data = source.toObject();
  delete data._id;
  delete data._stats;
  data.folder = null;
  const imported = await SceneClass.create(data, { renderSheet: false });
  if (!imported) throw new Error("O Foundry não concluiu a cópia da cena.");
  return imported;
}

/**
 * Installs a focused drop target on the native Scene directory.
 * The Foundry document bridge re-resolves the UUID at drop time, so stale
 * metadata in the Library never grants access to a document.
 */
export function installFoundrySidebarTransfer({ hooks, gameRef = globalThis.game, documentBridge = gameRef?.nexus?.documents } = {}) {
  if (!hooks || typeof hooks.on !== "function") throw new TypeError("O sistema de Hooks do Foundry é obrigatório.");
  const attached = new WeakSet();

  const onRenderSceneDirectory = app => {
    const element = app?.element;
    if (!element || typeof element.addEventListener !== "function" || attached.has(element)) return;
    attached.add(element);

    element.addEventListener("dragover", event => {
      if (!Array.from(event.dataTransfer?.types ?? []).includes(LIBRARY_RESOURCE_MIME)) return;
      event.preventDefault();
      if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
      element.classList?.add("nexus-library-import-drop-target");
    }, true);

    element.addEventListener("dragleave", event => {
      if (!element.contains?.(event.relatedTarget)) element.classList?.remove("nexus-library-import-drop-target");
    }, true);

    element.addEventListener("drop", async event => {
      if (!Array.from(event.dataTransfer?.types ?? []).includes(LIBRARY_RESOURCE_MIME)) return;
      const raw = event.dataTransfer?.getData?.(LIBRARY_RESOURCE_MIME) ?? "";
      let parsed;
      try { parsed = parseFoundrySceneLibraryDrag(raw); }
      catch (error) {
        event.preventDefault();
        event.stopPropagation();
        element.classList?.remove("nexus-library-import-drop-target");
        globalThis.ui?.notifications?.warn?.(error.message);
        return;
      }
      if (!parsed) return;
      event.preventDefault();
      event.stopPropagation();
      element.classList?.remove("nexus-library-import-drop-target");
      try {
        const imported = await importFoundrySceneToWorld({ uuid: parsed.uuid, gameRef, documentBridge });
        await app.render?.({ force: true });
        globalThis.ui?.notifications?.info?.("Cena importada para o mundo: " + String(imported.name ?? parsed.name) + ".");
      } catch (error) {
        globalThis.ui?.notifications?.warn?.("Não foi possível importar a cena: " + String(error?.message ?? error));
      }
    }, true);
  };

  hooks.on("renderSceneDirectory", onRenderSceneDirectory);
  return () => hooks.off?.("renderSceneDirectory", onRenderSceneDirectory);
}
