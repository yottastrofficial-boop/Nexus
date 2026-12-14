import assert from "node:assert/strict";
import { createGroupClipboardPayload, remapGroupClipboardPayload, getGroupClipboardTranslation } from "../scripts/core/group-clipboard.js";

const groups = [
  {
    id: "root", componentIds: ["a"], parentGroupId: "",
    childOrder: [{ type: "group", id: "nested" }, { type: "component", id: "a" }]
  },
  {
    id: "nested", componentIds: ["b"], parentGroupId: "root",
    childOrder: [{ type: "component", id: "b" }, { type: "group", id: "empty" }]
  },
  {
    id: "empty", componentIds: [], parentGroupId: "nested",
    geometryMode: "fixed", frame: { x: 120, y: 90, w: 180, h: 120 }
  },
  { id: "unrelated", componentIds: ["c"], parentGroupId: "" }
];
const components = [{ id: "a", x: 1 }, { id: "b", x: 2 }, { id: "c", x: 3 }];

const selectedGroup = createGroupClipboardPayload({
  groups, components, selectedGroupIds: ["root"]
});
assert.deepEqual(selectedGroup.components.map(item => item.id), ["a", "b"]);
assert.deepEqual(selectedGroup.groups.map(item => item.id), ["root", "nested", "empty"]);
assert.equal(selectedGroup.groups[1].parentGroupId, "root");
assert.equal(selectedGroup.groups[2].parentGroupId, "nested");
assert.deepEqual(selectedGroup.groups[0].childOrder, [
  { type: "group", id: "nested" }, { type: "component", id: "a" }
]);
assert.equal(selectedGroup.groups[2].geometryMode, "fixed");
assert.deepEqual(selectedGroup.groups[2].frame, { x: 120, y: 90, w: 180, h: 120 });

let nextId = 0;
const remapped = remapGroupClipboardPayload(selectedGroup, type => `${type}-new-${++nextId}`);
const rootCopy = remapped.groups.find(group => group.id === remapped.groupIdMap.get("root"));
const nestedCopy = remapped.groups.find(group => group.id === remapped.groupIdMap.get("nested"));
const emptyCopy = remapped.groups.find(group => group.id === remapped.groupIdMap.get("empty"));
assert.equal(rootCopy.parentGroupId, "");
assert.equal(nestedCopy.parentGroupId, rootCopy.id);
assert.equal(emptyCopy.parentGroupId, nestedCopy.id);
assert.deepEqual(rootCopy.childOrder, [
  { type: "group", id: nestedCopy.id },
  { type: "component", id: remapped.componentIdMap.get("a") }
]);
assert.deepEqual(nestedCopy.childOrder, [
  { type: "component", id: remapped.componentIdMap.get("b") },
  { type: "group", id: emptyCopy.id }
]);

const inferredFromComponents = createGroupClipboardPayload({
  groups, components, selectedComponentIds: ["a", "b"]
});
assert.deepEqual(inferredFromComponents.groups.map(group => group.id), ["root", "nested", "empty"],
  "selecting all descendants should copy the complete owning hierarchy");
assert.equal(inferredFromComponents.components.length, 2);

const partial = createGroupClipboardPayload({
  groups, components, selectedComponentIds: ["b"]
});
assert.deepEqual(partial.groups.map(group => group.id), ["nested", "empty"],
  "partial selection must retain the complete selected nested subtree without its unselected parent");

const emptyOnly = createGroupClipboardPayload({
  groups, components, selectedGroupIds: ["empty"]
});
assert.equal(emptyOnly.components.length, 0);
assert.deepEqual(emptyOnly.groups.map(group => group.id), ["empty"],
  "an explicitly selected empty fixed group must remain copyable");

console.log("NEXUS hierarchy clipboard regressions passed.");

const sourceGroup = { id: "copy-group", componentIds: ["nested-card"], metadata: { tags: ["original"] } };
const sourceComponent = { id: "nested-card", data: { values: [1, 2] } };
const isolated = createGroupClipboardPayload({
  groups: [sourceGroup],
  components: [sourceComponent],
  selectedGroupIds: ["copy-group"]
});
isolated.groups[0].metadata.tags.push("clipboard");
isolated.components[0].data.values.push(3);
assert.deepEqual(sourceGroup.metadata.tags, ["original"],
  "clipboard construction must deep-clone nested group metadata");
assert.deepEqual(sourceComponent.data.values, [1, 2],
  "clipboard construction must deep-clone nested component data");

const nestedOnlyParent = [
  { id: "parent-only", componentIds: [], parentGroupId: "" },
  { id: "selected-child", componentIds: ["only-card"], parentGroupId: "parent-only" }
];
const nestedOnlyCopy = createGroupClipboardPayload({
  groups: nestedOnlyParent,
  components: [{ id: "only-card", x: 10 }],
  selectedComponentIds: ["only-card"],
  selectedGroupIds: ["selected-child"]
});
assert.deepEqual(nestedOnlyCopy.groups.map(group => group.id), ["selected-child"],
  "an explicitly selected nested group must not pull in an otherwise empty ancestor just because all descendant cards are selected");

const duplicateIdentityPayload = createGroupClipboardPayload({
  groups: [
    { id: "dup-group", componentIds: ["dup-card"] },
    { id: "dup-group", componentIds: ["dup-card"] }
  ],
  components: [{ id: "dup-card" }, { id: "dup-card", label: "duplicate" }],
  selectedGroupIds: ["dup-group"]
});
assert.equal(duplicateIdentityPayload.groups.length, 1,
  "clipboard creation must keep only the first definition of a duplicated group ID");
assert.equal(duplicateIdentityPayload.components.length, 1,
  "clipboard creation must keep only the first definition of a duplicated component ID");
let duplicateId = 0;
const duplicateRemap = remapGroupClipboardPayload({
  groups: [{ id: "g" }, { id: "g" }],
  components: [{ id: "c" }, { id: "c" }],
}, type => `${type}-${++duplicateId}`);
assert.equal(duplicateRemap.groups.length, 1);
assert.equal(duplicateRemap.components.length, 1);

const boundedOffset = getGroupClipboardTranslation({
  components: [{ id: "edge-card", x: 760, y: 540, w: 30, h: 30 }],
  groups: [{ id: "edge-group", geometryMode: "fixed", frame: { x: 740, y: 520, w: 50, h: 60 } }]
}, { width: 800, height: 600 }, 20);
assert.deepEqual(boundedOffset, { dx: 10, dy: 20 },
  "components and fixed group frames must share one bounded offset at the Canvas edge");
const emptyGroupOffset = getGroupClipboardTranslation({
  components: [],
  groups: [{ id: "empty-edge", geometryMode: "fixed", frame: { x: 750, y: 500, w: 50, h: 100 } }]
}, { width: 800, height: 600 }, 20);
assert.deepEqual(emptyGroupOffset, { dx: 0, dy: 0 },
  "empty fixed groups must not be duplicated beyond the Canvas bounds");
