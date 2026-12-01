/**
 * Chat bridge for safe NEXUS templates, resource snapshots and live document values.
 * Uses native Foundry ChatMessage and per-client permission checks.
 */
const MAX_CHAT_CONTENT = 16000;
const BLOCKED_PATH_PARTS = new Set(["__proto__", "prototype", "constructor"]);
const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, char => ({
  "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
}[char]));

function safeMediaSource(value) {
  const source = String(value ?? "").trim();
  if (!source || source.length > 2048 || /[\u0000-\u001f]/.test(source)) return "";
  if (/^https?:\/\//i.test(source)) {
    try {
      const url = new URL(source);
      return ["http:", "https:"].includes(url.protocol) && !url.username && !url.password ? url.href : "";
    } catch { return ""; }
  }
  if (/^(?:data:|javascript:|file:|blob:|\\\\|\/\/)/i.test(source)) return "";
  if (source.split(/[?#]/, 1)[0].split("/").some(segment => segment === "..")) return "";
  return source.startsWith("/") || /^[\w.-]+(?:\/[\w.-]+)*\.[a-z0-9]{2,8}(?:[?#][^\s]*)?$/i.test(source) ? source : "";
}

export function normalizeNexusLibraryDropPayload(raw) {
let payload = raw;
    if (typeof raw === "string") {
      if (raw.length > 16384) throw new RangeError("O recurso arrastado é grande demais.");
      try { payload = JSON.parse(raw); } catch { throw new TypeError("Dados de arrasto inválidos."); }
    }
    if (!payload || typeof payload !== "object" || Array.isArray(payload)) throw new TypeError("Dados de Biblioteca inválidos.");
    const entries = Array.isArray(payload.resources) ? payload.resources : [payload];
    if (!entries.length || entries.length > 12) throw new RangeError("Arraste de 1 a 12 recursos por vez.");
    return entries.map(entry => {
      if (!entry || typeof entry !== "object" || typeof entry.providerId !== "string" ||
          typeof entry.collection !== "string" || typeof entry.entryId !== "string" ||
          !entry.providerId || !entry.collection || !entry.entryId) {
        throw new TypeError("O recurso não contém uma referência válida da Biblioteca.");
      }
      const sourceReference = entry.reference && typeof entry.reference === "object" ? entry.reference : {};
      const reference = {
        ...sourceReference,
        providerId: entry.providerId,
        collection: entry.collection,
        id: entry.entryId
      };
      return { ...entry, id: entry.entryId, reference };
    });
}

function safePropertyPath(path) {
  const value = String(path ?? "").trim();
  if (!value || value.length > 300 || value.split(".").some(part => !part || BLOCKED_PATH_PARTS.has(part) || part.startsWith("_"))) {
    throw new TypeError("Caminho de propriedade inválido.");
  }
  return value;
}

function getProperty(document, path) {
  let value = document;
  for (const key of safePropertyPath(path).split(".")) {
    if (value == null) return undefined;
    value = value[key];
    if (typeof value === "function") return undefined;
  }
  return value;
}

function toRoot(html) {
  if (html?.nodeType === 1) return html;
  if (html?.[0]?.nodeType === 1) return html[0];
  return null;
}

export function createNexusChatService({
  gameRef = globalThis.game,
  hooks = globalThis.Hooks,
  expressionEngine,
  documentBridge = gameRef?.nexus?.documents,
  audioAdapter = gameRef?.nexus?.audio,
  resolveUuid = globalThis.fromUuid
} = {}) {
  if (!expressionEngine) throw new TypeError("expressionEngine é obrigatório.");
  const cleanup = [];
  const on = (name, callback) => {
    if (typeof hooks?.on !== "function") return;
    const id = hooks.on(name, callback);
    cleanup.push(() => hooks.off?.(name, id));
  };

  const createContext = ({ actor = null, token = null, scene = null, user = gameRef?.user, ...extra } = {}) => ({
    ...extra,
    actor,
    token,
    scene,
    user,
    self: { ...(extra.self ?? {}), actor: extra.self?.actor ?? actor, token: extra.self?.token ?? token, scene: extra.self?.scene ?? scene, user: extra.self?.user ?? user }
  });
  const normalizeContext = context => {
    if (!context || typeof context !== "object") return createContext();
    if (context.self?.actor || !context.actor) return context;
    return { ...context, self: { ...(context.self ?? {}), actor: context.actor } };
  };
  const renderTemplate = (template, context = {}) => expressionEngine.renderTemplate(template, normalizeContext(context));

  const send = async ({ content, context = {}, speaker = null, flavor = "", whisper = null, mode = "snapshot" } = {}) => {
    const rendered = await renderTemplate(content, context);
    if (rendered.length > MAX_CHAT_CONTENT) throw new RangeError("Mensagem longa demais.");
    if (typeof gameRef?.messages?.documentClass?.create !== "function" && typeof globalThis.ChatMessage?.create !== "function") {
      throw new Error("ChatMessage do Foundry não está disponível.");
    }
    const ChatMessageClass = globalThis.ChatMessage ?? gameRef.messages.documentClass;
    const data = { content: rendered, speaker: speaker ?? (context.actor ? ChatMessageClass.getSpeaker({ actor: context.actor }) : ChatMessageClass.getSpeaker()), type: globalThis.CONST?.CHAT_MESSAGE_TYPES?.OTHER ?? 0 };
    if (flavor) data.flavor = escapeHtml(flavor);
    if (Array.isArray(whisper) && whisper.length) data.whisper = whisper;
    data.flags ??= {};
    data.flags.nexus ??= {};
    data.flags.nexus.chatMode = mode === "reference" ? "reference" : "snapshot";
    return ChatMessageClass.create(data);
  };

  const sendResource = async ({ resource, reference = resource?.reference, mode = "snapshot", context = {} } = {}) => {
    if (!resource || typeof resource !== "object") throw new TypeError("Recurso inválido.");
    const name = escapeHtml(resource.name ?? resource.title ?? "Recurso NEXUS");
    const description = escapeHtml(resource.description ?? "");
    const thumbnail = safeMediaSource(resource.thumbnail ?? resource.img ?? "");
    const source = safeMediaSource(resource.mediaUrl ?? resource.src ?? resource.path ?? resource.url ?? "");
    const type = String(resource.type ?? resource.kind ?? "").toLowerCase();
    let body = "";
    if (type.includes("audio") || /\.(?:mp3|ogg|wav|m4a|flac)(?:[?#]|$)/i.test(source)) {
      body = source ? '<audio controls preload="none" src="' + escapeHtml(source) + '"></audio>' : '<p>Fonte de áudio indisponível.</p>';
    } else if (type.includes("video") || /\.(?:mp4|webm|mov)(?:[?#]|$)/i.test(source)) {
      body = source ? '<video controls preload="metadata" src="' + escapeHtml(source) + '"></video>' : '<p>Fonte de vídeo indisponível.</p>';
    } else if (thumbnail) {
      body = '<img class="nexus-chat-resource-image" src="' + escapeHtml(thumbnail) + '" alt="' + name + '">';
    } else if (source && /^image\//i.test(String(resource.mimeType ?? ""))) {
      body = '<img class="nexus-chat-resource-image" src="' + escapeHtml(source) + '" alt="' + name + '">';
    }
    const audioUuid = String(reference?.uuid ?? resource.documentUuid ?? resource.uuid ?? "");
    if (["playlist", "playlist-sound", "playlistsound"].includes(type) || resource.documentType === "Playlist" || resource.documentType === "PlaylistSound") {
      if (audioUuid && audioAdapter) {
        body = '<button type="button" data-nexus-audio-uuid="' + escapeHtml(audioUuid) + '">Reproduzir no Foundry</button>' +
          '<button type="button" data-nexus-audio-stop-uuid="' + escapeHtml(audioUuid) + '">Parar</button>';
      } else body = '<p>Referência de Playlist indisponível.</p>';
    }
    const referenceData = mode === "reference" && reference ? JSON.stringify(reference) : "";
    const refAttr = referenceData ? ' data-nexus-resource-reference="' + escapeHtml(referenceData) + '"' : "";
    const html = '<article class="nexus-chat-resource-card"' + refAttr + '><header><strong>' + name + '</strong></header>' +
      body + (description ? '<p>' + description + '</p>' : "") + '</article>';
    return send({ content: html, context, mode });
  };

  const sendLibraryReference = async ({ reference, resource = null, mode = "reference", context = {} } = {}) => {
    if (!reference || typeof reference !== "object" || !reference.providerId) throw new TypeError("Referência da Biblioteca inválida.");
    const library = gameRef?.nexus?.library;
    if (typeof library?.resolve !== "function") throw new Error("Biblioteca NEXUS indisponível.");
    const resolved = await library.resolve(reference, resource);
    if (!resolved) throw new Error("O recurso referenciado não foi encontrado.");
    let descriptor;
    if (resolved.documentName) {
      descriptor = {
        name: resolved.name ?? resolved.label ?? "Documento Foundry",
        description: resolved.description ?? "",
        type: resolved.documentName === "PlaylistSound" ? "playlist-sound" : resolved.documentName.toLowerCase(),
        documentType: resolved.documentName,
        uuid: resolved.uuid,
        documentUuid: resolved.uuid,
        thumbnail: resolved.img ?? resolved.texture?.src ?? "",
        path: resolved.path ?? ""
      };
    } else if (typeof resolved === "object") {
      descriptor = { ...(resource ?? {}), ...resolved, reference };
    } else descriptor = { ...(resource ?? {}), name: String(resolved), reference };
    descriptor.reference ??= reference;
    if (!descriptor.uuid && reference.uuid) descriptor.uuid = reference.uuid;
    return sendResource({ resource: descriptor, reference, mode, context });
  };

  const sendLiveValue = async ({ uuid, path, label = "", presentation = "text", context = {} } = {}) => {
    const safeUuid = String(uuid ?? "").trim();
    const safePath = safePropertyPath(path);
    if (!safeUuid || safeUuid.length > 512 || !/^[\w.-]+(?:\.[\w.-]+)*$/.test(safeUuid)) throw new TypeError("UUID inválido.");
    if (!["text", "progress"].includes(presentation)) throw new TypeError("Apresentação inválida.");
    const html = '<span class="nexus-chat-live-value" data-nexus-live-uuid="' + escapeHtml(safeUuid) +
      '" data-nexus-live-path="' + escapeHtml(safePath) + '" data-nexus-live-presentation="' + presentation +
      '" data-nexus-live-label="' + escapeHtml(label) + '"><span class="nexus-chat-live-label">' +
      escapeHtml(label) + '</span><span class="nexus-chat-live-content">…</span></span>';
    return send({ content: html, context, mode: "reference" });
  };

  const hydrate = async html => {
    const root = toRoot(html);
    if (!root) return;
    const nodes = root.matches?.("[data-nexus-live-uuid]") ? [root] : [];
    nodes.push(...(root.querySelectorAll?.("[data-nexus-live-uuid]") ?? []));
    for (const node of nodes) {
      const uuid = node.dataset.nexusLiveUuid, path = node.dataset.nexusLivePath;
      try {
        const document = await resolveUuid?.(uuid);
        if (!document) throw new Error("Documento indisponível");
        if (typeof document.testUserPermission === "function" &&
            !document.testUserPermission(gameRef.user, "OBSERVER")) throw new Error("Sem permissão");
        const value = getProperty(document, path);
        const content = node.querySelector(".nexus-chat-live-content");
        if (!content) continue;
        if (node.dataset.nexusLivePresentation === "progress" && value && typeof value === "object") {
          const current = Number(value.value), maximum = Number(value.max);
          if (!Number.isFinite(current) || !Number.isFinite(maximum) || maximum <= 0) throw new Error("Valor inválido");
          const percent = Math.max(0, Math.min(100, current / maximum * 100));
          content.textContent = current + " / " + maximum;
          node.style.setProperty("--nexus-chat-live-percent", percent + "%");
          node.classList.add("is-progress");
        } else content.textContent = value == null ? "—" : String(value);
      } catch {
        const content = node.querySelector(".nexus-chat-live-content");
        if (content) content.textContent = "Referência indisponível";
      }
    }
  };


  const normalizeLibraryDropPayload = normalizeNexusLibraryDropPayload;

  const installComposer = () => {
    const installed = new WeakSet();
    on("renderChatLog", (application, html) => {
      const root = toRoot(html) ?? toRoot(application?.element);
      if (!root || installed.has(root)) return;
      installed.add(root);
      const form = root.querySelector("#chat-form, .chat-form, form");
      if (!form) return;
      const controller = new AbortController();
      cleanup.push(() => controller.abort());
      const signal = controller.signal;
      const toolbar = document.createElement("div");
      toolbar.className = "nexus-chat-composer-toolbar";
      const toggle = document.createElement("button");
      toggle.type = "button";
      toggle.className = "nexus-chat-composer-toggle";
      toggle.textContent = "NEXUS";
      toggle.setAttribute("aria-expanded", "false");
      toggle.setAttribute("aria-label", "Abrir compositor NEXUS");
      const hint = document.createElement("span");
      hint.className = "nexus-chat-composer-hint";
      hint.textContent = "Arraste recursos da Biblioteca para o chat";
      toolbar.append(toggle, hint);
      const panel = document.createElement("section");
      panel.className = "nexus-chat-composer-panel";
      panel.hidden = true;
      const title = document.createElement("label");
      title.textContent = "Mensagem NEXUS";
      const textarea = document.createElement("textarea");
      textarea.rows = 3;
      textarea.maxLength = MAX_CHAT_CONTENT;
      textarea.placeholder = "Escreva uma mensagem ou use {{self.actor.name}} e {{self.actor.system...}}";
      textarea.setAttribute("aria-label", "Conteúdo da mensagem NEXUS");
      const controls = document.createElement("div");
      controls.className = "nexus-chat-composer-actions";
      const insert = document.createElement("button");
      insert.type = "button";
      insert.textContent = "Inserir expressão";
      const mode = document.createElement("select");
      mode.setAttribute("aria-label", "Modo de envio dos recursos");
      for (const [value, label] of [["snapshot", "Enviar recurso como cópia"], ["reference", "Enviar referência"]]) {
        const option = document.createElement("option");
        option.value = value; option.textContent = label; mode.append(option);
      }
      const sendButton = document.createElement("button");
      sendButton.type = "button";
      sendButton.className = "nexus-chat-composer-send";
      sendButton.textContent = "Enviar";
      controls.append(insert, mode, sendButton);
      panel.append(title, textarea, controls);
      form.append(toolbar, panel);
      toggle.addEventListener("click", () => {
        panel.hidden = !panel.hidden;
        toggle.setAttribute("aria-expanded", String(!panel.hidden));
        if (!panel.hidden) textarea.focus();
      }, { signal });
      insert.addEventListener("click", () => {
        const snippet = "{{self.actor.name}}";
        const start = textarea.selectionStart ?? textarea.value.length;
        const end = textarea.selectionEnd ?? start;
        textarea.setRangeText(snippet, start, end, "end");
        textarea.focus();
      }, { signal });
      sendButton.addEventListener("click", async () => {
        const message = textarea.value.trim();
        if (!message) { textarea.focus(); return; }
        const actor = globalThis.canvas?.tokens?.controlled?.[0]?.actor ?? gameRef?.user?.character ?? null;
        try {
          await send({ content: message, context: createContext({ actor }) });
          textarea.value = "";
          panel.hidden = true;
          toggle.setAttribute("aria-expanded", "false");
        } catch (error) {
          globalThis.ui?.notifications?.warn?.("Não foi possível enviar a mensagem NEXUS: " + String(error?.message ?? error));
        }
      }, { signal });

      const dropSurface = root.querySelector("#chat-log, .chat-log") ?? root;
      dropSurface.addEventListener("dragover", event => {
        if (!Array.from(event.dataTransfer?.types ?? []).includes("application/x-nexus-library-resource")) return;
        event.preventDefault();
        if (event.dataTransfer) event.dataTransfer.dropEffect = "copy";
        root.classList.add("nexus-chat-library-drop-active");
      }, { signal });
      dropSurface.addEventListener("dragleave", event => {
        if (event.relatedTarget && dropSurface.contains(event.relatedTarget)) return;
        root.classList.remove("nexus-chat-library-drop-active");
      }, { signal });
      dropSurface.addEventListener("drop", async event => {
        const raw = event.dataTransfer?.getData?.("application/x-nexus-library-resource");
        if (!raw) return;
        event.preventDefault();
        event.stopPropagation();
        root.classList.remove("nexus-chat-library-drop-active");
        try {
          const entries = normalizeLibraryDropPayload(raw);
          const actor = globalThis.canvas?.tokens?.controlled?.[0]?.actor ?? gameRef?.user?.character ?? null;
          for (const entry of entries) {
            await sendLibraryReference({
              reference: entry.reference,
              resource: entry,
              mode: mode.value,
              context: createContext({ actor })
            });
          }
          globalThis.ui?.notifications?.info?.(entries.length === 1 ? "Recurso enviado ao chat." : entries.length + " recursos enviados ao chat.");
        } catch (error) {
          globalThis.ui?.notifications?.warn?.("Não foi possível enviar o recurso: " + String(error?.message ?? error));
        }
      }, { signal });
    });
  };

  const bindAudioControls = html => {
    const root = toRoot(html);
    if (!root || root.dataset.nexusAudioBound === "true") return;
    root.dataset.nexusAudioBound = "true";
    root.addEventListener("click", async event => {
      const playButton = event.target?.closest?.("[data-nexus-audio-uuid]");
      const stopButton = event.target?.closest?.("[data-nexus-audio-stop-uuid]");
      const button = playButton ?? stopButton;
      if (!button || !root.contains(button)) return;
      event.preventDefault(); event.stopPropagation();
      const uuid = button.dataset.nexusAudioUuid ?? button.dataset.nexusAudioStopUuid;
      try {
        if (!audioAdapter) throw new Error("Controlador de áudio NEXUS indisponível.");
        if (stopButton) await audioAdapter.stop(uuid);
        else await audioAdapter.play(uuid);
        globalThis.ui?.notifications?.info?.(stopButton ? "Reprodução interrompida." : "Reprodução enviada ao tocador do Foundry.");
      } catch (error) {
        globalThis.ui?.notifications?.warn?.(String(error?.message ?? error));
      }
    });
  };
  installComposer();
  on("renderChatMessageHTML", (_message, html) => { void hydrate(html); bindAudioControls(html); });
  on("renderChatMessage", (_message, html) => { void hydrate(html); bindAudioControls(html); });
  on("updateActor", actor => {
    for (const node of (globalThis.document?.querySelectorAll?.("[data-nexus-live-uuid]") ?? [])) {
      if (node.dataset.nexusLiveUuid === actor?.uuid) void hydrate(node.closest(".chat-message") ?? node);
    }
  });
  on("updateItem", item => {
    for (const node of (globalThis.document?.querySelectorAll?.("[data-nexus-live-uuid]") ?? [])) {
      if (node.dataset.nexusLiveUuid === item?.uuid) void hydrate(node.closest(".chat-message") ?? node);
    }
  });

  return Object.freeze({
    createContext,
    renderTemplate,
    send,
    sendResource,
    sendLibraryReference,
    sendLiveValue,
    hydrate,
    destroy: () => cleanup.splice(0).forEach(dispose => dispose())
  });
}
