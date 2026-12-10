import assert from "node:assert/strict";
import { getCanvasCornerContactClasses, updateCanvasConnectedCorners } from "../scripts/sheets/canvas-connected-corners.js";

const rect = (left, top, width, height) => ({
  left, top, right: left + width, bottom: top + height, width, height
});

const adjacent = getCanvasCornerContactClasses([
  rect(0, 0, 100, 100),
  rect(100, 0, 100, 100)
]);
assert.equal(adjacent.contacts, 1);
assert.deepEqual([...adjacent.classes[0]].sort(), ["corner-square-br", "corner-square-tr"], "the anchor squares only the two corners that touch the receiving side");
assert.deepEqual([...adjacent.classes[1]].sort(), ["corner-square-bl", "corner-square-tl"],
  "the receiving card squares only the corners that meet; both borders remain visible");

const partialEdge = getCanvasCornerContactClasses([
  rect(0, 0, 100, 100),
  rect(100, 35, 100, 40)
]);
assert.equal(partialEdge.contacts, 1);
assert.deepEqual([...partialEdge.classes[0]].filter(name => name.startsWith("corner-square")), [], "uncovered corners on the larger card must remain rounded");
assert.deepEqual([...partialEdge.classes[1]].sort(), ["corner-square-bl", "corner-square-tl", "touching-left"],
  "partial side contact adjusts corners only and keeps the complete borders");

const cornerContact = getCanvasCornerContactClasses([
  rect(0, 0, 100, 100),
  rect(100, 100, 80, 80)
]);
assert.equal(cornerContact.contacts, 1);
assert.deepEqual([...cornerContact.classes[0]], ["corner-square-br"], "the anchor bottom-right corner also touches the other card");
assert.deepEqual([...cornerContact.classes[1]], ["corner-square-tl"], "the receiving top-left corner becomes square independently");

const diagonalCases = [
  { neighbor: rect(0, 0, 100, 100), baseCorner: "tl", neighborCorner: "br" },
  { neighbor: rect(200, 0, 100, 100), baseCorner: "tr", neighborCorner: "bl" },
  { neighbor: rect(0, 200, 100, 100), baseCorner: "bl", neighborCorner: "tr" },
  { neighbor: rect(200, 200, 100, 100), baseCorner: "br", neighborCorner: "tl" }
];
for (const scenario of diagonalCases) {
  const contact = getCanvasCornerContactClasses([
    rect(100, 100, 100, 100),
    scenario.neighbor
  ]);
  assert.equal(contact.contacts, 1, `diagonal contact at ${scenario.baseCorner} must be detected`);
  assert.deepEqual(
    [...contact.classes[0]].filter(name => name.startsWith("corner-square-")),
    [`corner-square-${scenario.baseCorner}`],
    `only the base component's ${scenario.baseCorner} corner may be squared`
  );
  assert.deepEqual(
    [...contact.classes[1]].filter(name => name.startsWith("corner-square-")),
    [`corner-square-${scenario.neighborCorner}`],
    `only the neighbor's ${scenario.neighborCorner} corner may be squared`
  );
}

const separated = getCanvasCornerContactClasses([
  rect(0, 0, 100, 100),
  rect(104, 0, 100, 100)
], 2.5);
assert.equal(separated.contacts, 0);
assert.deepEqual([...separated.classes[0]], []);
assert.deepEqual([...separated.classes[1]], []);

const partialReceiverEdge = getCanvasCornerContactClasses([
  rect(0, 0, 100, 40),
  rect(100, 0, 100, 100)
]);
assert.equal(partialReceiverEdge.contacts, 1);
assert.deepEqual(partialReceiverEdge.cuts[1].left, [], "partial contacts must never create border cuts");
assert.equal(partialReceiverEdge.classes[1].has("contact-cut-left"), false);
assert.ok(partialReceiverEdge.classes[1].has("corner-square-tl"));
assert.deepEqual([...partialReceiverEdge.classes[0]].sort(), ["corner-square-br", "corner-square-tr"],
  "the anchor corners that meet the receiving side are squared independently");


const createNode = (bounds, initialClasses = []) => {
  const classes = new Set(initialClasses);
  const customProperties = new Map();
  const style = {
    width: `${bounds.width}px`, height: `${bounds.height}px`,
    setProperty: (name, value) => customProperties.set(name, value),
    removeProperty: name => customProperties.delete(name),
    getPropertyValue: name => customProperties.get(name) ?? ""
  };
  return {
    hidden: false,
    style,
    offsetWidth: bounds.width,
    offsetHeight: bounds.height,
    getBoundingClientRect: () => bounds,
    classList: {
      add: (...names) => names.forEach(name => classes.add(name)),
      remove: (...names) => names.forEach(name => classes.delete(name)),
      contains: name => classes.has(name),
      toggle: (name, force) => {
        const enabled = force ?? !classes.has(name);
        if (enabled) classes.add(name);
        else classes.delete(name);
        return enabled;
      }
    }
  };
};

const component = createNode(rect(0, 0, 100, 100));
const groupSurface = createNode(rect(100, 35, 80, 40));
const canvas = {
  dataset: {},
  querySelectorAll: selector => selector === ".nexus-component"
    ? [component]
    : selector === ".nexus-group-surface" ? [groupSurface] : []
};
const domResult = updateCanvasConnectedCorners(canvas);
assert.equal(domResult.surfaces, 2, "components and group frames share the contact calculation");
assert.equal(domResult.contacts, 1);
assert.equal(component.classList.contains("nexus-component-touching-right"), false, "a partial contact must not hide the anchor edge");
assert.equal(component.classList.contains("nexus-component-corner-square-tr"), false);
assert.equal(component.classList.contains("nexus-component-corner-square-br"), false);
assert.equal(groupSurface.classList.contains("nexus-group-touching-left"), false, "group surfaces retain their complete border");
assert.equal(groupSurface.classList.contains("nexus-group-corner-square-tl"), true);
assert.equal(groupSurface.classList.contains("nexus-group-corner-square-bl"), true);

console.log("NEXUS Canvas connected corners: tests passed.");


// Contact classes are recomputed after geometry changes and stale classes are removed.
const movingABounds = rect(0, 0, 100, 100);
const movingBBounds = rect(200, 0, 100, 100);
const movingA = createNode(movingABounds);
const movingB = createNode(movingBBounds);
const movingCanvas = {
  dataset: {},
  querySelectorAll: selector => selector === ".nexus-component" ? [movingA, movingB] : []
};
assert.equal(updateCanvasConnectedCorners(movingCanvas).contacts, 0);
Object.assign(movingBBounds, rect(100, 0, 100, 100));
assert.equal(updateCanvasConnectedCorners(movingCanvas).contacts, 1,
  "moving a component into contact must update connected corner classes");
assert.equal(movingA.classList.contains("nexus-component-touching-right"), false);
assert.equal(movingB.classList.contains("nexus-component-touching-left"), false);

const partialAnchor = createNode(rect(0, 0, 100, 40));
const partialReceiver = createNode(rect(100, 0, 100, 100));
const partialCanvas = {
  dataset: {},
  querySelectorAll: selector => selector === ".nexus-component" ? [partialAnchor, partialReceiver] : []
};
updateCanvasConnectedCorners(partialCanvas);
assert.equal(partialReceiver.classList.contains("nexus-component-contact-cut-left"), true);
assert.match(partialReceiver.style.getPropertyValue("--nexus-contact-cut-left"), /linear-gradient\(to bottom/);
assert.equal(partialAnchor.classList.contains("nexus-component-contact-cut-right"), false);
Object.assign(movingBBounds, rect(200, 0, 100, 100));
assert.equal(updateCanvasConnectedCorners(movingCanvas).contacts, 0,
  "moving a component away must remove stale contact classes");
assert.equal(movingA.classList.contains("nexus-component-touching-right"), false);


// Internal components must not affect the outer border of their own group.
const internalMember = createNode(rect(0, 0, 100, 100), []);
internalMember.classList.add("is-group-member");
internalMember.dataset = { groupId: "group-a" };
const ownGroupSurface = createNode(rect(0, 0, 100, 100));
ownGroupSurface.dataset = { groupId: "group-a", parentGroupId: "" };
const externalNeighbor = createNode(rect(100, 25, 100, 50));
externalNeighbor.dataset = {};
const groupedCanvas = {
  dataset: {},
  querySelectorAll: selector => selector === ".nexus-component"
    ? [internalMember, externalNeighbor]
    : selector === ".nexus-group-surface" ? [ownGroupSurface] : []
};
const groupedResult = updateCanvasConnectedCorners(groupedCanvas);
assert.equal(groupedResult.surfaces, 3, "all visible surfaces are counted, including internal members");
assert.equal(groupedResult.contacts, 1, "only the group surface and external component form a contact");
assert.equal(externalNeighbor.classList.contains("nexus-component-touching-left"), false,
  "the external component keeps its complete border beside the group surface");
assert.equal(internalMember.classList.contains("nexus-component-corner-square-tr"), false,
  "an internal member cannot square the outer group corner");
assert.equal(internalMember.classList.contains("nexus-component-contact-cut-right"), false,
  "an internal member cannot cut its own group's external border");

// Nested group frames are containment, not neighboring surfaces.
const nestedParentFrame = createNode(rect(0, 0, 200, 200));
nestedParentFrame.dataset = { groupId: "parent", parentGroupId: "" };
const nestedChildFrame = createNode(rect(20, 20, 100, 100));
nestedChildFrame.dataset = { groupId: "child", parentGroupId: "parent" };
const nestedCanvas = {
  dataset: {},
  querySelectorAll: selector => selector === ".nexus-component" ? []
    : selector === ".nexus-group-surface" ? [nestedParentFrame, nestedChildFrame] : []
};
assert.equal(updateCanvasConnectedCorners(nestedCanvas).contacts, 0,
  "a parent group must not react to its own child group's frame");
assert.equal(nestedParentFrame.classList.contains("nexus-group-corner-square-tl"), false);
assert.equal(nestedChildFrame.classList.contains("nexus-group-corner-square-tl"), false);


// Hierarchy-aware contact calculation keeps inner dividers while isolating
// every group frame from its own members and from ancestor/descendant frames.
const rootSurface = createNode(rect(0, 0, 200, 160));
rootSurface.dataset = { groupId: "root-group", parentGroupId: "" };
const innerLeft = createNode(rect(20, 25, 60, 60));
innerLeft.dataset = { groupId: "root-group" };
innerLeft.classList.add("is-group-member");
const innerRight = createNode(rect(80, 25, 60, 60));
innerRight.dataset = { groupId: "root-group" };
innerRight.classList.add("is-group-member");
const outsideCard = createNode(rect(200, 30, 100, 90));
outsideCard.dataset = {};
const childSurface = createNode(rect(30, 100, 100, 50));
childSurface.dataset = { groupId: "child-group", parentGroupId: "root-group" };
const siblingChildSurface = createNode(rect(130, 100, 60, 50));
siblingChildSurface.dataset = { groupId: "sibling-child", parentGroupId: "root-group" };
const hierarchyCanvas = {
  dataset: {},
  querySelectorAll: selector => selector === ".nexus-component"
    ? [innerLeft, innerRight, outsideCard]
    : selector === ".nexus-group-surface"
      ? [rootSurface, childSurface, siblingChildSurface] : []
};
const hierarchyResult = updateCanvasConnectedCorners(hierarchyCanvas);
assert.equal(hierarchyResult.surfaces, 6);
assert.equal(hierarchyResult.contacts, 3,
  "only same-level contacts count: inner cards, root group/external card, and sibling child groups");
assert.equal(innerRight.classList.contains("nexus-component-touching-left"), false,
  "cards inside a group retain both complete borders at their shared edge");
assert.equal(outsideCard.classList.contains("nexus-component-touching-left"), false,
  "the external root-level card retains its complete border beside the root group");
assert.equal(siblingChildSurface.classList.contains("nexus-group-touching-left"), false,
  "sibling subgroups retain both complete borders at their shared edge");
assert.equal(rootSurface.classList.contains("nexus-group-corner-square-tl"), false,
  "the root group is not flattened by its own child components or nested groups");
assert.equal(childSurface.classList.contains("nexus-group-corner-square-tl"), false,
  "a child group does not react to its ancestor surface");
