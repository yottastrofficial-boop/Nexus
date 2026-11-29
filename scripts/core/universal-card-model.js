const MAX_CARD_TAGS = 32;
const ALLOWED_CAPABILITIES = new Set(["open","preview","play","edit","duplicate","reference","insert","contain","export","import","delete","resolve"]);
const ICONS = Object.freeze({
  actor:"fa-solid fa-user", actors:"fa-solid fa-users", item:"fa-solid fa-cube", items:"fa-solid fa-cubes",
  scene:"fa-solid fa-map", scenes:"fa-solid fa-map", journal:"fa-solid fa-book-open", journals:"fa-solid fa-book-open",
  macro:"fa-solid fa-code", macros:"fa-solid fa-code", playlist:"fa-solid fa-music", playlists:"fa-solid fa-music",
  tables:"fa-solid fa-dice", cards:"fa-solid fa-clone", media:"fa-solid fa-photo-film", asset:"fa-solid fa-shapes",
  component:"fa-solid fa-puzzle-piece", composition:"fa-solid fa-layer-group", layout:"fa-solid fa-table-cells-large",
  template:"fa-solid fa-copy", logic:"fa-solid fa-diagram-project", theme:"fa-solid fa-palette",
  style:"fa-solid fa-brush", document:"fa-solid fa-file-lines"
});
const cleanText = (value, limit=240) => String(value ?? "").replace(/[\u0000-\u001f\u007f]/g," ").trim().slice(0,limit);
const isPlainObject = value => Boolean(value && typeof value==="object" && !Array.isArray(value) &&
  (Object.getPrototypeOf(value)===Object.prototype || Object.getPrototypeOf(value)===null));

export function normalizeUniversalCardReference(raw) {
  if (!isPlainObject(raw)) return null;
  const providerId=cleanText(raw.providerId,64), id=cleanText(raw.id ?? raw.uuid ?? raw.key,256);
  if (!/^[a-z][a-z0-9._-]{1,63}$/i.test(providerId) || !id) return null;
  const reference={providerId,id};
  for (const key of ["uuid","collection","documentName","documentType","pack","builtin","key","scope","moduleId","version"]) {
    const value=cleanText(raw[key],256);
    if (value) reference[key]=value;
  }
  return Object.freeze(reference);
}
function normalizeThumbnail(value) {
  const source=cleanText(value,2048);
  if (!source || source.includes("\\") || source.startsWith("//")) return "";
  if (/^https?:\/\//i.test(source)) {
    try { const url=new URL(source); return ["http:","https:"].includes(url.protocol) && !url.username && !url.password ? url.href : ""; }
    catch { return ""; }
  }
  if (/^[a-z][a-z0-9+.-]*:/i.test(source)) return "";
  let parts;
  try { parts=source.split(/[?#]/,1)[0].split("/").map(part=>decodeURIComponent(part)); }
  catch { return ""; }
  if (parts.some(part=>part==="." || part===".." || part.includes("/") || /[\u0000-\u001f]/.test(part))) return "";
  return source;
}
function normalizeTags(raw) {
  if (!Array.isArray(raw)) return [];
  return [...new Set(raw.map(tag=>cleanText(tag,48)).filter(Boolean))].slice(0,MAX_CARD_TAGS);
}
function normalizeCapabilities(raw) {
  if (!Array.isArray(raw)) return [];
  return [...new Set(raw.map(value=>cleanText(value,32).toLowerCase()).filter(value=>ALLOWED_CAPABILITIES.has(value)))];
}

/** One generic visual representation for any catalog content. Stores a stable reference, never a document snapshot or executable payload. */
export function createUniversalCardModel(resource={}) {
  const reference=normalizeUniversalCardReference(resource.reference ?? {
    providerId:resource.providerId,id:resource.id,uuid:resource.uuid,collection:resource.collection
  });
  if (!reference) throw new TypeError("O cartão universal precisa de uma referência estável.");
  const kind=cleanText(resource.kind ?? "content",48).toLowerCase();
  const type=cleanText(resource.type ?? resource.documentType ?? kind,64);
  const iconKey=cleanText(resource.documentName ?? resource.reference?.documentName ?? type ?? kind,48).toLowerCase();
  return normalizeUniversalCard({
    schemaVersion:1, reference,
    title:cleanText(resource.name ?? resource.title ?? "Conteúdo",120) || "Conteúdo",
    subtitle:[type,cleanText(resource.origin,32)].filter(Boolean).join(" · "),
    description:cleanText(resource.description,400), thumbnail:resource.thumbnail,
    mediaSource:resource.mediaSource, mediaType:resource.mediaType,
    icon:ICONS[iconKey] ?? ICONS[kind] ?? ICONS.document,
    tags:resource.tags, capabilities:resource.capabilities
  });
}
export function normalizeUniversalCard(raw) {
  if (!isPlainObject(raw)) return null;
  const reference=normalizeUniversalCardReference(raw.reference);
  if (!reference) return null;
  const icon=cleanText(raw.icon,80);
  return Object.freeze({
    schemaVersion:1, reference,
    title:cleanText(raw.title,120) || "Conteúdo",
    subtitle:cleanText(raw.subtitle,100),
    description:cleanText(raw.description,400),
    thumbnail:normalizeThumbnail(raw.thumbnail),
    mediaSource:normalizeThumbnail(raw.mediaSource),
    mediaType:["audio","video","image"].includes(raw.mediaType) ? raw.mediaType : "",
    icon:/^fa-(?:solid|regular|brands|light|thin|duotone) fa-[a-z0-9-]+$/.test(icon) ? icon : ICONS.document,
    tags:Object.freeze(normalizeTags(raw.tags)),
    capabilities:Object.freeze(normalizeCapabilities(raw.capabilities))
  });
}
