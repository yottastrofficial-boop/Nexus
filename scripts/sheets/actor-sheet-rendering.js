import { updateSheetResourcePreview } from "./actor-sheet-media.js";
const renderFontAwesomeTokens = root => {
  if (!root) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const nodes = [];
  while (walker.nextNode()) {
    const node = walker.currentNode;
    if (/\bfa-(?:solid|regular|brands|light|thin|duotone)\s+fa-[a-z0-9-]+\b/i.test(node.textContent ?? "")
      && !node.parentElement?.closest("script,style,textarea,input,code,pre")) nodes.push(node);
  }
  for (const node of nodes) {
    const source = node.textContent ?? "";
    const pattern = /\bfa-(?:solid|regular|brands|light|thin|duotone)\s+fa-[a-z0-9-]+\b/gi;
    const fragment = document.createDocumentFragment();
    let cursor = 0, match;
    while ((match = pattern.exec(source))) {
      if (match.index > cursor) fragment.append(document.createTextNode(source.slice(cursor, match.index)));
      const icon = document.createElement("i");
      icon.className = match[0];
      icon.setAttribute("aria-hidden", "true");
      fragment.append(icon);
      cursor = pattern.lastIndex;
    }
    if (cursor < source.length) fragment.append(document.createTextNode(source.slice(cursor)));
    node.replaceWith(fragment);
  }
};
export function renderActorSheetRichMedia(sheet, root, { resolveNexusBinding, isMediaSource, COMPONENTS } = {}) {

    sheet._nexusMediaObserver?.disconnect();
    sheet._nexusMediaObserver = null;
    sheet._queueNexusMediaSource = (node, source, preload = "metadata") => {
      const observer = sheet._nexusMediaObserver;
      if (!observer) { node.src = source; node.preload = preload; return true; }
      node.dataset.nexusLazyMediaSrc = source;
      node.dataset.nexusLazyMediaPreload = preload;
      node.preload = "none";
      observer.observe(node);
      return true;
    };
    if (typeof IntersectionObserver === "function") {
      const observer = new IntersectionObserver(entries => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const node = entry.target;
          const source = node.dataset.nexusLazyMediaSrc;
          if (source && node.isConnected) {
            node.src = source;
            node.preload = node.dataset.nexusLazyMediaPreload ?? "metadata";
            node.load?.();
          }
          delete node.dataset.nexusLazyMediaSrc;
          delete node.dataset.nexusLazyMediaPreload;
          observer.unobserve(node);
        }
      }, { rootMargin: "180px 0px", threshold: 0.01 });
      sheet._nexusMediaObserver = observer;
    }

    const safeUrl = value => { try { const source=String(value??"").trim(); if(!source)return ""; const url = new URL(source, window.location.href); return ["http:", "https:"].includes(url.protocol) ? url.href : ""; } catch (_) { return ""; } };
    const createMedia = (value, label = "", forceImage = false, displayMode = "auto") => {
      const safe = safeUrl(value); if (!safe || displayMode === "text") return null;
      const clean = safe.split(/[?#]/)[0].toLowerCase();
      const image = displayMode === "image" || (displayMode === "auto" && (forceImage || /\.(?:png|jpe?g|jpe|jfif|pjpeg|pjp|gif|apng|webp|avif|svg|bmp|dib|tif|tiff|ico|heic|heif|jxl)$/.test(clean) || /^data:image\//i.test(safe)));
      const audio = displayMode === "audio" || (displayMode === "auto" && (/\.(?:mp3|ogg|wav|m4a|aac|flac|opus)$/.test(clean) || /^data:audio\//i.test(safe)));
      const video = displayMode === "video" || (displayMode === "auto" && (/\.(?:mp4|webm|ogv|mov|m4v|mkv|avi|mpeg|mpg|3gp)$/.test(clean) || /^data:video\//i.test(safe)));
      if (image) { const n=document.createElement("img"); n.src=safe; n.alt=label||"Mídia incorporada"; n.loading="lazy"; n.className="nexus-rich-image nexus-adaptive-image"; return n; }
      if (audio) { const n=document.createElement("audio"); n.controls=true; n.preload="none"; n.className="nexus-rich-audio nexus-adaptive-audio"; if(!sheet._queueNexusMediaSource?.(n,safe,"none")) n.src=safe; return n; }
      if (video) { const n=document.createElement("video"); n.controls=true; n.preload="metadata"; n.className="nexus-rich-video nexus-adaptive-video"; if(!sheet._queueNexusMediaSource?.(n,safe,"metadata")) n.src=safe; return n; }
      const a=document.createElement("a"); a.href=safe; a.target="_blank"; a.rel="noopener noreferrer"; a.textContent=label||value; a.className="nexus-rich-link"; return a;
    };
    const renderExpressionText = (node, allowPlainUrls = false) => {
      if (!node) return;
      const source = node.dataset.nexusExpressionSource ?? (node.textContent ?? "");
      if (!node.dataset.nexusExpressionSource) node.dataset.nexusExpressionSource = source;
      const pattern = allowPlainUrls ? /\\{\\{\\s*([^{}]+?)\\s*\\}\\}|https?:\\/\\/[^\\s<>]+/gi : /\\{\\{\\s*([^{}]+?)\\s*\\}\\}/gi;
      if (!pattern.test(source)) return;
      pattern.lastIndex = 0;
      const fragment = document.createDocumentFragment();
      let cursor = 0, match;
      while ((match = pattern.exec(source))) {
        if (match.index > cursor) fragment.append(document.createTextNode(source.slice(cursor, match.index)));
        const wrapped = match[1] !== undefined;
        const token = wrapped ? String(match[1]).trim() : String(match[0]).replace(/[),.!?;]+$/, "").trim();
        let resolved = token, forceImage = false;
        if (wrapped && !/^https?:\\/\\//i.test(token)) {
          const binding = resolveNexusBinding(sheet.actor, token);
          resolved = binding.value == null ? "" : String(binding.value).trim();
          forceImage = binding.path === "img" || /\\.(?:img|image|portrait|avatar|token)$/i.test(binding.path || token) || binding.alias?.type === "image";
        }
        const explicitUrl = wrapped && /^https?:\\/\\//i.test(token);
        const resolvedIsMedia = wrapped && !explicitUrl && isMediaSource(resolved);
        const media = explicitUrl ? createMedia(token, token, false, "auto")
          : resolvedIsMedia ? createMedia(resolved, token, forceImage)
          : (!wrapped ? createMedia(token, token, false, "auto") : null);
        fragment.append(media ?? document.createTextNode(wrapped ? (resolved || match[0]) : match[0]));
        cursor = pattern.lastIndex;
      }
      if (cursor < source.length) fragment.append(document.createTextNode(source.slice(cursor)));
      const signature = [...fragment.childNodes].map(child => child.nodeType === 3
        ? "text:" + child.textContent
        : [child.tagName, child.className ?? "", child.getAttribute?.("src") ?? child.getAttribute?.("href") ?? "", child.textContent ?? ""].join(":")
      ).join("\\u001f");
      node.dataset.richRendered = "true";
      node.dataset.nexusExpressionText = "true";
      if (node.dataset.nexusRenderedSignature === signature) return;
      node.replaceChildren(fragment);
      node.dataset.nexusRenderedSignature = signature;
    };
    const componentById = new Map();
    for (const component of sheet._currentLayout?.components ?? []) {
      if (!componentById.has(component.id)) componentById.set(component.id, component);
    }
    // Reaproveita as referências DOM durante atualizações do Actor. A lista é
    // reconstruída somente quando a ficha é renderizada novamente.
    const assetTextNodes = [...root.querySelectorAll(".nexus-asset-text")];
    for (const node of assetTextNodes) {
      const card = node.closest(".nexus-component");
      const component = componentById.get(card?.dataset.id);
      renderExpressionText(node, true);
    }
    root.querySelectorAll(".nexus-component-content, .nexus-component-heading").forEach(container => {
      const walker=document.createTreeWalker(container,NodeFilter.SHOW_TEXT); const nodes=[];
      while(walker.nextNode()) if(/\{\{[^{}]+\}\}|https?:\/\/[^\s<>]+/i.test(walker.currentNode.textContent??"")) nodes.push(walker.currentNode);
      for(const textNode of nodes){const wrapper=document.createElement("span");textNode.replaceWith(wrapper);wrapper.append(document.createTextNode(textNode.textContent));renderExpressionText(wrapper,true);}
    });
    // Os wrappers são criados pelo TreeWalker acima. Mantê-los em cache evita
    // consultas globais ao DOM a cada atualização de propriedade do Actor.
    const expressionTextNodes = [...root.querySelectorAll("[data-nexus-expression-text]:not(.nexus-asset-text)")];
    sheet._refreshRichExpressions = componentIds => {
      const shouldRefresh = node => !componentIds || componentIds.has(node.closest(".nexus-component")?.dataset.id);
      for (const node of assetTextNodes) {
        if (!node.isConnected || !shouldRefresh(node)) continue;
        const card = node.closest(".nexus-component");
        const component = componentById.get(card?.dataset.id);
        renderExpressionText(node, true);
      }
      for (const node of expressionTextNodes) {
        if (node.isConnected && shouldRefresh(node)) renderExpressionText(node, true);
      }
      renderFontAwesomeTokens(root);
    };
    sheet._renderAdaptiveContent(root, createMedia);
    renderFontAwesomeTokens(root);
}

export function renderActorSheetAdaptiveContent(sheet, root, createMedia, { resolveNexusBinding, isMediaSource, COMPONENTS } = {}) {

    if (!root) return;
    const renderMedia = createMedia ?? ((value, label, forceImage, displayMode = "auto") => {
      const safe = (() => { try { const source=String(value??"").trim(); if(!source)return ""; const url = new URL(source, window.location.href); return ["http:","https:"].includes(url.protocol) ? url.href : ""; } catch (_) { return ""; } })();
      if (!safe || displayMode === "text") return null;
      const clean=safe.split(/[?#]/)[0].toLowerCase();
      const image=displayMode === "image" || (displayMode === "auto" && (forceImage || /\.(?:png|jpe?g|jpe|jfif|pjpeg|pjp|gif|apng|webp|avif|svg|bmp|dib|tif|tiff|ico|heic|heif|jxl)$/.test(clean) || /^data:image\//i.test(safe)));
      const audio=displayMode === "audio" || (displayMode === "auto" && (/\.(?:mp3|ogg|wav|m4a|aac|flac|opus)$/.test(clean) || /^data:audio\//i.test(safe)));
      const video=displayMode === "video" || (displayMode === "auto" && (/\.(?:mp4|webm|ogv|mov|m4v|mkv|avi|mpeg|mpg|3gp)$/.test(clean) || /^data:video\//i.test(safe)));
      const node=document.createElement(image?"img":audio?"audio":video?"video":"a"); node.className="nexus-adaptive-media";
      if(image){node.src=safe;node.alt=label||"";node.loading="lazy";}
      else if(audio){node.src=safe;node.controls=true;node.preload="none";}
      else if(video){node.src=safe;node.controls=true;node.preload="metadata";}
      else {node.href=safe;node.target="_blank";node.rel="noopener noreferrer";node.textContent=label||value;}
      return node;
    });
    const componentById = new Map();
    for (const component of sheet._currentLayout?.components ?? []) {
      if (!componentById.has(component.id)) componentById.set(component.id, component);
    }
    root.querySelectorAll(".nexus-component[data-id]").forEach(card => {
      const component = componentById.get(card.dataset.id);
      if (component?.type !== "sheet-resource") return;
      const context = sheet._componentContext?.(component);
      updateSheetResourcePreview(card.querySelector(".nexus-sheet-resource-preview"), {
        label: context?.sheetResourceLabel ?? component.sheetContent1 ?? "PV",
        icon: context?.sheetResourceIcon ?? component.sheetContent2 ?? "❤️",
        current: context?.value ?? "—",
        max: context?.max ?? "—",
        color: component.sheetColor ?? "#d94b4b",
        trackColor: component.sheetTrackColor ?? "#080d14",
        orientation: component.sheetOrientation ?? "horizontal"
      });
    });
    root.querySelectorAll(".nexus-component[data-id]").forEach(card=>{
      const component=componentById.get(card.dataset.id); if(!component || component.type==="token" || component.type==="asset-image") return;
      const definition=COMPONENTS[component.type] ?? {};
      const rawPath=String(component.dataPath ?? definition.path ?? "").trim(); if(!rawPath) return;
      const wrappedMedia=rawPath.match(/^\{\{\s*(https?:\/\/[^{}]+?)\s*\}\}$/i);
       const directMedia=isMediaSource(wrappedMedia?.[1]??rawPath)?(wrappedMedia?.[1]??rawPath):"";
       const binding=directMedia?{value:directMedia,path:""}:resolveNexusBinding(sheet.actor,rawPath), raw=binding.value;
      if(raw===undefined || raw===null || typeof raw==="object") return;
      const value=String(raw).trim(); if(!value || !isMediaSource(value)) return;
      const forceImage=binding.path==="img" || /\.(?:img|image|portrait|avatar|token)$/i.test(binding.path||rawPath) || binding.alias?.type==="image";
      const content=card.querySelector(".nexus-component-content"); if(!content) return;
      const walker=document.createTreeWalker(content,NodeFilter.SHOW_TEXT), matches=[];
      while(walker.nextNode()){const text=walker.currentNode;if(text.parentElement?.closest("a,button,input,textarea,select,.nexus-rich-image,.nexus-adaptive-media"))continue;if(text.textContent.trim()===value)matches.push(text);}
      for(const text of matches){const media=renderMedia(value,value,forceImage,"auto");if(media){text.replaceWith(media);}}
    });
}
