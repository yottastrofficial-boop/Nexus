import assert from "node:assert/strict";
import { normalizeSheetSelection, resolveSheetFocusTarget } from "../scripts/sheets/sheet-focus-controller.js";
const components = [{ id: "a", type: "text" }, { id: "b", type: "resource" }];
assert.deepEqual(normalizeSheetSelection(["a","a","missing","","b"],components),["a","b"]);
assert.deepEqual(normalizeSheetSelection(new Set(["b","a"]),components),["b","a"]);
assert.deepEqual(normalizeSheetSelection(["old"],components),[]);
assert.equal(resolveSheetFocusTarget({selectedIds:["b"],focusTargetId:"a",components}),components[1]);
assert.equal(resolveSheetFocusTarget({selectedIds:["a","b"],focusTargetId:"a",components}),null);
assert.equal(resolveSheetFocusTarget({selectedIds:[],focusTargetId:"a",components}),components[0]);
assert.equal(resolveSheetFocusTarget({selectedIds:[],focusTargetId:"deleted",components}),null);
console.log("sheet-focus-controller: selection and target resolution passed");

// --- SheetSelectionState: single source of truth ---------------------------
import { SheetSelectionState } from "../scripts/sheets/sheet-focus-controller.js";
{
  const layoutComponents = [{ id: "a" }, { id: "b" }, { id: "c" }];
  const groups = [{ id: "g1" }];
  const state = new SheetSelectionState();
  assert.equal(state.mode, "empty");
  assert.equal(state.inspectorTarget(layoutComponents), null, "Sem seleção, o Inspector fica vazio");

  assert.deepEqual(state.select(["a"], layoutComponents), ["a"]);
  assert.equal(state.mode, "single");
  assert.equal(state.inspectorTarget(layoutComponents).id, "a", "Clique seleciona e o Inspector aponta para o componente");
  state.select(["b"], layoutComponents);
  assert.equal(state.inspectorTarget(layoutComponents).id, "b", "Trocar a seleção atualiza o alvo sem segundo clique");

  state.select(["a", "b"], layoutComponents);
  assert.equal(state.mode, "multiple");
  assert.equal(state.editorTargetId, null);
  assert.equal(state.inspectorTarget(layoutComponents), null, "Seleção múltipla não mostra um componente arbitrário");

  state.select(["a", "ghost"], layoutComponents);
  assert.deepEqual([...state.ids], ["a"], "Ids inexistentes são descartados na seleção");

  state.select(["b"], layoutComponents); state.setGroupId("g1"); state.setFocusedPanel("component");
  assert.equal(state.invalidate(layoutComponents, groups), false, "Estado válido não muda");
  assert.equal(state.invalidate([{ id: "a" }], []), true, "Exclusão do componente invalida seleção, alvo e grupo");
  assert.equal(state.ids.size, 0);
  assert.equal(state.editorTargetId, null);
  assert.equal(state.groupId, null);
  assert.equal(state.inspectorTarget([{ id: "a" }]), null, "Alvo excluído nunca é devolvido");
  assert.equal(state.focusedPanelKey, "component", "Foco de painel é independente da seleção");

  state.select(["a"], layoutComponents); state.setGroupId("g1"); state.clear();
  assert.equal(state.mode, "empty");
  assert.equal(state.groupId, null);

  // Reabrir painéis não deve depender de elementos: o estado guarda apenas identificadores.
  state.select(["c"], layoutComponents);
  assert.equal(state.inspectorTarget(layoutComponents).id, "c");
  assert.equal(JSON.stringify([...state.ids]), '["c"]');

  const live = new SheetSelectionState();
  live.replaceIds(["x", "y"]);
  assert.ok(live.ids instanceof Set, "ids é sempre um Set");
  live.ids.delete("x");
  assert.deepEqual([...live.ids], ["y"], "O Set exposto é o estado real (compatibilidade com código legado)");
}
console.log("SheetSelectionState: single-source selection invariants passed");
