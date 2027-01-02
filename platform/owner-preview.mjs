export const OWNER_PREVIEW_STORAGE_KEY = "symbiotyc.platform.ownerPreviewHost";
const OWNER_PREVIEW_HOST_PATTERN = /^desktop-[a-f0-9]{32}\.symbiotyc\.net$/i;

export function ownerPreviewUrl(host) {
  if (typeof host !== "string" || !OWNER_PREVIEW_HOST_PATTERN.test(host)) return null;
  return `https://${host}/vnc.html?autoconnect=true&resize=remote`;
}

export function initialiseOwnerPreview({
  documentRef = globalThis.document,
  locationRef = globalThis.location,
  historyRef = globalThis.history,
  storageRef,
} = {}) {
  let storage = storageRef;
  try {
    storage ??= globalThis.sessionStorage;
  } catch {
    return false;
  }
  if (!documentRef || !locationRef || !historyRef || !storage) return false;

  const fragment = new URLSearchParams(String(locationRef.hash || "").replace(/^#/, ""));
  if (fragment.has("owner-preview-host")) {
    const candidate = fragment.get("owner-preview-host");
    if (ownerPreviewUrl(candidate)) {
      try {
        storage.setItem(OWNER_PREVIEW_STORAGE_KEY, candidate);
      } catch {
        // Do not leave a capability in the address bar if storage is unavailable.
      }
    }
    fragment.delete("owner-preview-host");
    try {
      historyRef.replaceState(null, "", `${locationRef.pathname || "/"}${locationRef.search || ""}`);
    } catch {
      // The page can still work when history mutation is restricted.
    }
  }

  let host = null;
  try {
    host = storage.getItem(OWNER_PREVIEW_STORAGE_KEY);
  } catch {
    host = null;
  }

  const link = documentRef.querySelector("#ownerPreviewLink");
  const status = documentRef.querySelector("#ownerPreviewStatus");
  if (!link) return false;

  const href = ownerPreviewUrl(host);
  if (href) {
    link.href = href;
    link.setAttribute("aria-disabled", "false");
    link.removeAttribute("tabindex");
    if (status) status.textContent = "Машина доступна в этом браузере.";
    return true;
  }

  link.removeAttribute("href");
  link.setAttribute("aria-disabled", "true");
  link.setAttribute("tabindex", "-1");
  if (status) status.textContent = "Личный доступ к машине не подключён в этом браузере.";
  return false;
}
