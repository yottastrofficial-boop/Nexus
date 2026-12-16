/**
 * Pure media-source validation and preview classification for Library resources.
 *
 * Shared by presentation and sheet adapters so consumers do not need to import
 * the catalog Explorer to decide whether a resource can be inserted.
 */

export function normalizeSafeLibraryMediaSource(value) {
  const source = String(value ?? "").trim();
  if (!source || source.length > 2048 || source.includes(String.fromCharCode(92)) || /[\u0000-\u001f]/.test(source)) return "";
  if (/^https?:\/\//i.test(source)) {
    try {
      const parsed = new URL(source);
      return ["http:", "https:"].includes(parsed.protocol) && !parsed.username && !parsed.password ? parsed.href : "";
    } catch { return ""; }
  }
  if (/^[a-z][a-z0-9+.-]*:/i.test(source) || source.startsWith("//")) return "";
  const path = source.split(/[?#]/, 1)[0];
  let segments;
  try { segments = path.split("/").map(segment => decodeURIComponent(segment)); }
  catch { return ""; }
  if (segments.some(segment => segment === "." || segment === ".." || segment.includes("/"))) return "";
  if (source.startsWith("/")) return /^\/[a-z0-9_./-]+(?:[?#][^\s]*)?$/i.test(source) ? source : "";
  return /^[a-z0-9_.-]+(?:\/[a-z0-9_.-]+)*(?:[?#][^\s]*)?$/i.test(source) ? source : "";
}

/** Returns a lightweight, inert preview model for a media resource. */
export function getLibraryMediaPreviewModel(resource = {}, resolved = {}) {
  const data = resolved && typeof resolved === "object" && !Array.isArray(resolved) ? resolved : {};
  const source = normalizeSafeLibraryMediaSource(data.path ?? data.url ?? data.src ?? resource.thumbnail);
  const mime = String(data.mimeType ?? data.mime ?? data.type ?? "").split(";", 1)[0].trim().toLowerCase();
  const extension = (source.split(/[?#]/, 1)[0].split(".").pop() ?? "").toLowerCase();
  const isSvg = mime === "image/svg+xml" || extension === "svg";
  const nativeImageMime = ["image/png", "image/jpeg", "image/gif", "image/apng", "image/webp", "image/avif", "image/bmp", "image/x-icon", "image/vnd.microsoft.icon"].includes(mime);
  const nativeImageExtension = ["png", "jpg", "jpeg", "gif", "apng", "webp", "avif", "bmp", "ico"].includes(extension);
  const unsupportedDeclaredImage = mime.startsWith("image/") && !nativeImageMime;
  const mediaType = (!isSvg && !unsupportedDeclaredImage && (nativeImageMime || nativeImageExtension))
    ? "image"
    : (mime.startsWith("audio/") || ["mp3", "ogg", "wav", "m4a", "flac", "opus"].includes(extension))
      ? "audio"
      : (mime.startsWith("video/") || ["mp4", "webm", "ogv", "mov"].includes(extension))
        ? "video" : "unsupported";
  return {
    kind: "media",
    title: "Prévia de mídia",
    summary: source ? (mediaType === "unsupported" ? "Formato sem prévia nativa reconhecida." : "Recurso de mídia disponível.") : "Este recurso não possui uma origem de mídia segura para pré-visualização.",
    source,
    mediaType
  };
}

/** Returns an insertable image source, or an empty string for unsupported media. */
export function getLibraryMediaInsertionSource(resource = {}, resolved = {}) {
  if (resource?.kind !== "media" || resource?.reference?.collection !== "media") return "";
  const rawSource = resolved?.path ?? resolved?.url ?? resolved?.src;
  if (typeof rawSource !== "string" || !rawSource.trim()) return "";
  const preview = getLibraryMediaPreviewModel(resource, resolved);
  const source = rawSource.trim();
  return preview?.mediaType === "image" && preview.source === source ? source : "";
}
