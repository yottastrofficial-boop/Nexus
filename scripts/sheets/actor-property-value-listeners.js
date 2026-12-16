/**
 * Registers Actor property value editor interactions.
 * Persistence and validation are delegated to the shared property writer.
 */
import { ActorPropertyWriteError } from "../core/actor-property-write-service.js";

export function activateActorPropertyValueListeners(sheet, inspectorNamespace, isSheetOwnedControl, dependencies) {
  const { propertyWriteService } = dependencies;
  if (typeof propertyWriteService?.write !== "function") {
    throw new TypeError("O editor de propriedades exige o serviço de escrita do Actor.");
  }

  $(document).on(`input${inspectorNamespace}`, "[data-property-value]", event => {
    const input = event.currentTarget;
    if (!isSheetOwnedControl(input)) return;
    if (input.tagName === "TEXTAREA") {
      input.style.height = "auto";
      const lineHeight = Number.parseFloat(getComputedStyle(input).lineHeight) || 16;
      const maxHeight = lineHeight * 5 + 16;
      input.style.height = `${Math.min(input.scrollHeight, maxHeight)}px`;
      input.style.overflowY = input.scrollHeight > maxHeight ? "auto" : "hidden";
    }
  });

  // Validation and persistence run in the shared per-Actor queue.
  $(document).on(`change${inspectorNamespace}`, "[data-property-value]", async event => {
    const input = event.currentTarget;
    if (!isSheetOwnedControl(input)) return;
    try {
      await propertyWriteService.write(
        sheet.actor,
        input.dataset.propertyPath,
        input.value,
        input.dataset.propertyKind
      );
      sheet._refreshBoundComponentsSafely();
    } catch (error) {
      if (error instanceof ActorPropertyWriteError) {
        if (error.fallbackValue !== undefined) input.value = String(error.fallbackValue ?? "");
        globalThis.ui?.notifications?.warn?.(error.message);
      }
    }
  });
}
