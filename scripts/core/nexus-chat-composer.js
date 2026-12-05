/**
 * Adds an optional composer to the native Foundry chat log.
 * Library resources are received through the existing NEXUS drag contract.
 */

const RESOURCE_MIME = "application/x-nexus-library-resource";
const MAX_DROP_ITEMS = 20;
const MAX_DROP_LENGTH = 65536;

const asRoot = value => {
  if (value?.nodeType === 1) return value;
  if (value?.[0]?.nodeType === 1) return value[0];
  return null;
};

export function normalizeChatLibraryDrop(payload) {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    throw new TypeError("Conteúdo arrastado inválido.");
  }
  const entries = Array.isArray(payload.resources) ? payload.resources : [payload];
  if (!entries.length || entries.length > MAX_DROP_ITEMS) {
    throw new RangeError("Arraste entre 1 e " + MAX_DROP_ITEMS + " recursos por vez.");
  }
  const normalized = [];
  const seen = new Set();
  for (const entry of entries) {
    const providerId = String(entry?.providerId ?? "").trim();
    const id = String(entry?.entryId ?? entry?.id ?? "").trim();
    if (!providerId || !id || providerId.length > 128 || id.length > 512) continue;
    const key = providerId + ":" + id;
    if (seen.has(key)) continue;
    seen.add(key);
    const reference = {
      ...(entry.reference && typeof entry.reference === "object" ? entry.reference : {}),
      providerId,
      id,
      ...(entry.collection ? { collection: String(entry.collection) } : {})
    };
    normalized.push({
      providerId,
      id,
      reference,
      resource: {
        ...entry,
        providerId,
        id,
        name: String(entry.name ?? entry.title ?? "Recurso NEXUS"),
        type: String(entry.type ?? entry.kind ?? "resource"),
        reference
      }
    });
  }
  if (!normalized.length) throw new TypeError("Nenhum recurso válido foi encontrado no arrasto.");
  return normalized;
}

function getExplicitChatContext(gameRef) {
  const token = globalThis.canvas?.tokens?.controlled?.length === 1
    ? globalThis.canvas.tokens.controlled[0]
    : null;
  const actor = token?.actor ?? null;
  return actor && gameRef?.nexus?.chat?.createContext
    ? gameRef.nexus.chat.createContext({ actor, token: token.document ?? token })
    : {};
}

function makeComposer(documentRef) {
  const panel = documentRef.createElement("section");
  panel.className = "nexus-chat-composer";
  panel.dataset.nexusChatComposer = "true";
  panel.innerHTML = `
    <div class="nexus-chat-composer-head">
      <strong>Compositor NEXUS</strong>
      <span>Complemento do chat nativo</span>
    </div>
    <label class="nexus-chat-composer-label">
      Mensagem
      <textarea data-nexus-chat-text rows="3" placeholder="Escreva uma mensagem ou use {{self.actor.system...}}"></textarea>
    </label>
    <div class="nexus-chat-composer-drop" data-nexus-chat-drop tabindex="0" role="button" aria-label="Área para soltar recursos da Biblioteca">
      <i class="fa-solid fa-arrow-down-to-bracket" aria-hidden="true"></i>
      <span data-nexus-chat-drop-label>Arraste recursos da Biblioteca para cá</span>
    </div>
    <ul class="nexus-chat-composer-queue" data-nexus-chat-queue aria-live="polite"></ul>
    <div class="nexus-chat-composer-actions">
      <label>Tipo de envio
        <select data-nexus-chat-mode>
          <option value="snapshot">Snapshot</option>
          <option value="reference">Referência</option>
        </select>
      </label>
      <span data-nexus-chat-status role="status" aria-live="polite"></span>
      <button type="button" data-nexus-chat-send><i class="fa-solid fa-paper-plane" aria-hidden="true"></i> Enviar</button>
    </div>`;
  return panel;
}

export function createNexusChatComposer({
  hooks = globalThis.Hooks,
  gameRef = globalThis.game,
  documentRef = globalThis.document,
  chatService = gameRef?.nexus?.chat
} = {}) {
  const hookIds = [];
  const mountedPanels = new Set();
  const on = (name, callback) => {
    if (typeof hooks?.on !== "function") return;
    hookIds.push([name, hooks.on(name, callback)]);
  };

  const mount = html => {
    const root = asRoot(html);
    if (!root || root.querySelector("[data-nexus-chat-composer]") || !chatService) return;
    const nativeForm = root.querySelector(".chat-form, #chat-form, form.chat-form");
    if (!nativeForm?.parentElement) return;
    const panel = makeComposer(documentRef);
    const textarea = panel.querySelector("[data-nexus-chat-text]");
    const drop = panel.querySelector("[data-nexus-chat-drop]");
    const queue = panel.querySelector("[data-nexus-chat-queue]");
    const status = panel.querySelector("[data-nexus-chat-status]");
    const sendButton = panel.querySelector("[data-nexus-chat-send]");
    const mode = panel.querySelector("[data-nexus-chat-mode]");
    const pending = [];
    let sending = false;

    const renderQueue = () => {
      queue.replaceChildren();
      for (const [index, item] of pending.entries()) {
        const row = documentRef.createElement("li");
        const name = documentRef.createElement("span");
        name.textContent = item.resource.name;
        const remove = documentRef.createElement("button");
        remove.type = "button";
        remove.textContent = "Remover";
        remove.setAttribute("aria-label", "Remover " + item.resource.name);
        remove.addEventListener("click", () => {
          pending.splice(index, 1);
          renderQueue();
        });
        row.append(name, remove);
        queue.append(row);
      }
      const label = panel.querySelector("[data-nexus-chat-drop-label]");
      if (label) label.textContent = pending.length
        ? pending.length + " recurso(s) pronto(s) para envio — solte mais para adicionar"
        : "Arraste recursos da Biblioteca para cá";
      queue.hidden = pending.length === 0;
    };

    const acceptDrop = event => {
      const types = Array.from(event.dataTransfer?.types ?? []);
      if (!types.includes(RESOURCE_MIME)) return;
      event.preventDefault();
      event.stopPropagation();
      drop.classList.add("is-drop-target");
      try {
        const raw = event.dataTransfer.getData(RESOURCE_MIME);
        if (!raw || raw.length > MAX_DROP_LENGTH) throw new RangeError("O arrasto excede o limite permitido.");
        const parsed = normalizeChatLibraryDrop(JSON.parse(raw));
        const known = new Set(pending.map(item => item.providerId + ":" + item.id));
        for (const item of parsed) {
          const key = item.providerId + ":" + item.id;
          if (!known.has(key) && pending.length < MAX_DROP_ITEMS) {
            pending.push(item);
            known.add(key);
          }
        }
        renderQueue();
        status.textContent = pending.length + " recurso(s) na fila.";
        status.dataset.state = "success";
      } catch (error) {
        status.textContent = String(error?.message ?? error);
        status.dataset.state = "error";
      }
    };

    drop.addEventListener("dragenter", event => {
      if (Array.from(event.dataTransfer?.types ?? []).includes(RESOURCE_MIME)) {
        event.preventDefault();
        drop.classList.add("is-drop-target");
      }
    });
    drop.addEventListener("dragover", event => {
      if (Array.from(event.dataTransfer?.types ?? []).includes(RESOURCE_MIME)) {
        event.preventDefault();
        if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
      }
    });
    drop.addEventListener("dragleave", event => {
      if (!drop.contains(event.relatedTarget)) drop.classList.remove("is-drop-target");
    });
    drop.addEventListener("drop", event => {
      drop.classList.remove("is-drop-target");
      acceptDrop(event);
    });
    drop.addEventListener("keydown", event => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        status.textContent = "Solte aqui um ou mais recursos arrastados da Biblioteca.";
      }
    });

    sendButton.addEventListener("click", async () => {
      if (sending) return;
      const message = textarea.value.trim();
      if (!message && !pending.length) {
        status.textContent = "Escreva uma mensagem ou adicione recursos.";
        return;
      }
      sending = true;
      sendButton.disabled = true;
      status.textContent = "Enviando…";
      status.dataset.state = "pending";
      try {
        if (message) {
          await chatService.sendText({
            content: message,
            context: getExplicitChatContext(gameRef)
          });
          textarea.value = "";
        }
        while (pending.length) {
          const item = pending[0];
          await chatService.sendLibraryReference({
            reference: item.reference,
            resource: item.resource,
            mode: mode.value,
            context: getExplicitChatContext(gameRef)
          });
          pending.shift();
          renderQueue();
        }
        status.textContent = "Envio concluído.";
        status.dataset.state = "success";
      } catch (error) {
        status.textContent = "Envio interrompido: " + String(error?.message ?? error);
        status.dataset.state = "error";
      } finally {
        sending = false;
        sendButton.disabled = false;
      }
    });

    nativeForm.parentElement.insertBefore(panel, nativeForm);
    for (const reference of mountedPanels) if (!reference.deref()) mountedPanels.delete(reference);
    mountedPanels.add(new WeakRef(panel));
  };

  on("renderChatLog", (_application, html) => mount(html));
  return Object.freeze({
    mount,
    destroy() {
      for (const [name, id] of hookIds.splice(0)) hooks?.off?.(name, id);
      for (const reference of mountedPanels) reference.deref()?.remove?.();
      mountedPanels.clear();
    }
  });
}
