// Adaptador jQuery MÍNIMO para testes: registra `.on()/.off()` e despacha eventos para os handlers
// registrados pelo código de produção. Não é uma reimplementação do jQuery: qualquer outro método
// encadeado é um no-op que devolve a própria coleção.
// Semântica coberta: `$(node)`, `.find(sel)` (vinculação direta, resolvida no momento do disparo),
// `.on(eventos[, seletor], handler)` (delegado quando há seletor), `.off(.namespace)`.
// NÃO coberto: bubbling nativo, ordem entre handlers nativos e jQuery, stopPropagation real.
const parseEvents = text => String(text ?? "").split(/\s+/).filter(Boolean).map(token => {
  const [type, ...namespaces] = token.split(".");
  return { type, namespace: namespaces.length ? `.${namespaces.join(".")}` : "" };
});

export const createJQueryRecorder = () => {
  let registrations = [];

  const collection = (owner, selector = null, scope = null) => {
    const base = { 0: owner, owner, selector, scope };
    const matchesNow = () => {
      if (!selector) return owner ? [owner] : [];
      try { return [...scope.querySelectorAll(selector)]; } catch { return []; }
    };
    return new Proxy(base, {
      get(target, key) {
        if (key === "0" || key === "owner" || key === "selector" || key === "scope") return key === "0" ? target[0] : target[key];
        if (key === "length") return matchesNow().length;
        if (key === "find") return nextSelector => collection(owner, nextSelector, selector ? owner : (owner ?? scope));
        if (key === "on") {
          return (events, selectorOrHandler, maybeHandler) => {
            const delegated = typeof selectorOrHandler === "string" ? selectorOrHandler : null;
            const handler = delegated ? maybeHandler : selectorOrHandler;
            for (const { type, namespace } of parseEvents(events)) registrations.push({ type, namespace, delegated, handler, owner, selector, scope });
            return collection(owner, selector, scope);
          };
        }
        if (key === "off") {
          return events => {
            const wanted = parseEvents(events);
            registrations = registrations.filter(item => item.owner !== owner || !wanted.some(entry => (!entry.type || entry.type === item.type) && (!entry.namespace || entry.namespace === item.namespace)));
            return collection(owner, selector, scope);
          };
        }
        if (key === Symbol.iterator) return function* () { yield* matchesNow(); };
        return () => collection(owner, selector, scope);
      }
    });
  };

  const $ = node => collection(node ?? null);

  const handlersFor = (type, node) => registrations.filter(item => item.type === type).flatMap(item => {
    if (item.delegated) {
      const hit = node.closest?.(item.delegated);
      return hit && item.owner?.contains?.(hit) !== false ? [{ item, currentTarget: hit }] : [];
    }
    if (!item.selector) return item.owner === node ? [{ item, currentTarget: node }] : [];
    let nodes = [];
    try { nodes = [...item.scope.querySelectorAll(item.selector)]; } catch { /* seletor não suportado pelo DOM simulado */ }
    return nodes.includes(node) ? [{ item, currentTarget: node }] : [];
  });

  const trigger = async (node, type, init = {}) => {
    const event = { type, target: node, defaultPrevented: false, preventDefault() { this.defaultPrevented = true; }, stopPropagation() {}, ...init };
    for (const { item, currentTarget } of handlersFor(type, node)) {
      event.currentTarget = currentTarget;
      await item.handler(event);
    }
    return event;
  };

  return {
    $, trigger,
    reset() { registrations = []; },
    count: (namespace = "") => registrations.filter(item => !namespace || item.namespace === namespace).length,
    get registrations() { return registrations; }
  };
};
