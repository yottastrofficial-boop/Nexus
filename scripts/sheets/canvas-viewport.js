/**
 * Lightweight Canvas sizing for every sheet mode.
 * The editor controller is loaded only when appearance mode is opened.
 */
import { applyScopedTheme } from "../core/theme.js";

export function activateCanvasViewport(sheet, html) {
  sheet._nexusViewportCleanup?.();
  sheet._nexusViewportCleanup = null;

  const root = html?.[0];
  const canvas = root?.querySelector?.(".nexus-canvas");
  const stage = root?.querySelector?.(".nexus-canvas-stage");
  if (!canvas || !stage) return;

  const layout = sheet._currentLayout ?? {};
  applyScopedTheme(root.querySelector(".nexus-sheet"), layout);
  canvas.style.setProperty("--nexus-font-size", `${layout.fontSize ?? 13}px`);
  canvas.style.setProperty("--nexus-secondary-font-size", `${layout.secondaryFontSize ?? 11}px`);
  canvas.style.setProperty("--nexus-value-font-size", `${layout.valueFontSize ?? 20}px`);
  applyScopedTheme(canvas, layout, { colors: true });
  const appWindow = root.closest(".application, .window-app");
  applyScopedTheme(appWindow, layout, { base: false, colors: true, windowTokens: true });

  let pendingFrame = 0;
  let lastScale = null;
  const fitCanvas = () => {
    if (!stage.isConnected || !canvas.isConnected) return;
    const stageWidth = stage.clientWidth;
    const stageHeight = stage.clientHeight;
    if (stageWidth <= 0 || stageHeight <= 0) return;

    const width = Math.max(800, Math.round(Number(canvas.dataset.layoutWidth) || 800));
    const height = Math.max(800, Math.round(Number(canvas.dataset.layoutHeight) || 800));
    canvas.style.width = width + "px";
    canvas.style.height = height + "px";
    canvas.style.minWidth = width + "px";
    canvas.style.minHeight = height + "px";
    canvas.style.boxSizing = "content-box";
    const scaleX = stageWidth / width;
    const scaleY = stageHeight / height;
    // Nunca reduzir o Canvas para caber no viewport: áreas menores rolam.
    const scale = Number(Math.max(1, Math.min(1.5, Math.min(scaleX, scaleY))).toFixed(4));

    // Evita escrita de estilo e invalidação de layout quando o zoom não mudou.
    if (scale === lastScale) return;
    canvas.style.zoom = String(scale);
    lastScale = scale;
  };
  const scheduleFitCanvas = () => {
    if (pendingFrame) return;
    pendingFrame = requestAnimationFrame(() => {
      pendingFrame = 0;
      fitCanvas();
    });
  };

  sheet._fitNexusCanvas = scheduleFitCanvas;
  const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(scheduleFitCanvas) : null;
  observer?.observe(stage);
  scheduleFitCanvas();

  sheet._nexusViewportCleanup = () => {
    observer?.disconnect();
    if (pendingFrame) cancelAnimationFrame(pendingFrame);
    pendingFrame = 0;
    if (sheet._fitNexusCanvas === scheduleFitCanvas) sheet._fitNexusCanvas = null;
  };
}
