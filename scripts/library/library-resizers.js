import { startPointerDrag } from "./pointer-drag.js";

/**
 * Redimensionadores da Biblioteca (colunas da lista e painéis laterais).
 * O estado fica com quem chama (a janela o preserva entre renderizações); aqui só há
 * a ligação entre os handles do DOM, o estado e as variáveis CSS que aplicam as larguras.
 */

// Larguras mínimas por coluna da lista (Nome, Tipo, Origem). A medição inicial usa um piso
// ligeiramente maior na 3ª coluna para não nascer comprimida.
export const LIBRARY_LIST_COLUMN_MIN = Object.freeze([180, 100, 100]);
const LIST_COLUMN_INITIAL_MIN = Object.freeze([180, 100, 110]);

export const LIBRARY_PANEL_LIMITS = Object.freeze({
  navigation: Object.freeze({ fallback: 200, min: 200, max: 360 }),
  inspector: Object.freeze({ fallback: 200, min: 200, max: 460 })
});

export function clampPanelWidth(value, fallback, min, max) {
  const numeric = Number(value);
  return Math.max(min, Math.min(max, Number.isFinite(numeric) && numeric > 0 ? Math.round(numeric) : fallback));
}

export function normalizeLibraryPanelSizes(sizes) {
  const { navigation, inspector } = LIBRARY_PANEL_LIMITS;
  return {
    navigation: clampPanelWidth(sizes?.navigation, navigation.fallback, navigation.min, navigation.max),
    inspector: clampPanelWidth(sizes?.inspector, inspector.fallback, inspector.min, inspector.max)
  };
}

/**
 * @param {object} options
 * @param {Element[]} options.handles  handles `[data-library-column-resize]`, na ordem das colunas
 * @param {Element|null} options.header  cabeçalho da lista (mede as colunas na primeira interação)
 * @param {Element} options.container  lista (recebe a variável CSS)
 * @param {{widths: number[]|null}} options.state  estado preservado pela janela
 */
export function bindLibraryListColumnResizers({ handles, header, container, state }) {
  const apply = () => {
    const widths = state.widths;
    if (!widths || widths.length < 3) return;
    const template = widths.slice(0, 3).map(width => Math.round(width) + "px").join(" ");
    header?.style.setProperty("--nexus-library-list-columns", template);
    container.style.setProperty("--nexus-library-list-columns", template);
  };
  const ensureWidths = () => {
    if (state.widths) return state.widths;
    state.widths = [...(header?.querySelectorAll("[data-library-list-column]") ?? [])]
      .slice(0, 3).map((column, columnIndex) => Math.max(LIST_COLUMN_INITIAL_MIN[columnIndex], column.getBoundingClientRect().width));
    return state.widths;
  };
  if (state.widths) apply();
  handles.forEach((handle, index) => {
    handle.addEventListener("pointerdown", event => {
      if (event.button !== 0) return;
      event.preventDefault();
      const widths = ensureWidths();
      const startX = event.clientX;
      const startWidth = widths[index];
      const minWidth = LIBRARY_LIST_COLUMN_MIN[index];
      startPointerDrag(handle, event, {
        onMove: moveEvent => {
          widths[index] = Math.max(minWidth, startWidth + moveEvent.clientX - startX);
          apply();
        }
      });
    });
    handle.addEventListener("keydown", event => {
      if (!["ArrowLeft", "ArrowRight"].includes(event.key)) return;
      event.preventDefault();
      const widths = ensureWidths();
      const direction = event.key === "ArrowRight" ? 1 : -1;
      widths[index] = Math.max(LIBRARY_LIST_COLUMN_MIN[index], widths[index] + direction * (event.shiftKey ? 24 : 8));
      apply();
    });
  });
  return { apply };
}

/**
 * @param {object} options
 * @param {Element} options.root  contêiner com os handles `[data-library-resize]`
 * @param {Element} options.appRoot  elemento que recebe as variáveis CSS de largura
 * @param {{navigation: number, inspector: number}} options.sizes  estado (mutado) preservado pela janela
 */
export function bindLibraryPanelResizers({ root, appRoot, sizes }) {
  const apply = () => {
    const navigationWidth = sizes.navigation + "px";
    appRoot.style.setProperty("--nexus-library-navigation-width", navigationWidth);
    // Mantém o token histórico da barra lateral sincronizado com o token atual.
    appRoot.style.setProperty("--nexus-library-sidebar-width", navigationWidth);
    appRoot.style.setProperty("--nexus-library-inspector-width", sizes.inspector + "px");
  };
  apply();
  root.querySelectorAll("[data-library-resize]").forEach(handle => {
    const isNavigation = handle.dataset.libraryResize === "sidebar";
    const key = isNavigation ? "navigation" : "inspector";
    const { min, max } = LIBRARY_PANEL_LIMITS[key];
    handle.setAttribute("aria-valuemin", String(min));
    handle.setAttribute("aria-valuemax", String(max));
    handle.setAttribute("aria-valuenow", String(sizes[key]));
    const update = value => {
      const clamped = Math.max(min, Math.min(max, Math.round(value)));
      sizes[key] = clamped;
      handle.setAttribute("aria-valuenow", String(clamped));
      apply();
    };
    handle.addEventListener("pointerdown", event => {
      if (event.button !== 0) return;
      event.preventDefault();
      const startX = event.clientX;
      const startWidth = sizes[key];
      handle.classList.add("is-resizing");
      startPointerDrag(handle, event, {
        onMove: moveEvent => update(startWidth + (isNavigation ? 1 : -1) * (moveEvent.clientX - startX)),
        onFinish: () => handle.classList.remove("is-resizing")
      });
    });
    handle.addEventListener("keydown", event => {
      if (!["ArrowLeft", "ArrowRight"].includes(event.key)) return;
      event.preventDefault();
      const direction = (event.key === "ArrowRight" ? 1 : -1) * (isNavigation ? 1 : -1);
      update(sizes[key] + direction * (event.shiftKey ? 25 : 10));
    });
  });
  return { apply };
}
