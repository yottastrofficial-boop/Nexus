/**
 * Arrasto por ponteiro compartilhado pelos redimensionadores da Biblioteca.
 * Captura o ponteiro no handle e garante a remoção dos listeners ao terminar
 * (pointerup, pointercancel ou perda da captura), uma única vez.
 */
export function startPointerDrag(handle, event, { onMove, onFinish } = {}) {
  let finished = false;
  const move = moveEvent => onMove?.(moveEvent);
  const finish = () => {
    if (finished) return;
    finished = true;
    handle.removeEventListener("pointermove", move);
    handle.removeEventListener("pointerup", finish);
    handle.removeEventListener("pointercancel", finish);
    handle.removeEventListener("lostpointercapture", finish);
    onFinish?.();
  };
  handle.addEventListener("pointermove", move);
  handle.addEventListener("pointerup", finish);
  handle.addEventListener("pointercancel", finish);
  handle.addEventListener("lostpointercapture", finish);
  try { handle.setPointerCapture?.(event.pointerId); } catch { /* captura indisponível: o arrasto segue sem ela */ }
  return finish;
}
