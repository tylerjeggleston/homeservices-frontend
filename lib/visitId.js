// One id per visit (browser tab), for the funnel step report only. Made on first use, so it is never
// blank, and kept in sessionStorage so it carries from the splash page into the form.
// Separate from the consent recorder's session id, which often isn't ready when the first steps are
// logged. Leads still store the recorder's id (getConsentSessionId in ServiceFunnel.js).
const KEY = "rw_visit_id";
let memoryId = ""; // used if the browser blocks sessionStorage

function newId() {
  try {
    if (window.crypto?.randomUUID) return window.crypto.randomUUID();
  } catch (_) {}
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
}

export function getVisitId() {
  if (typeof window === "undefined") return "";
  try {
    const saved = window.sessionStorage.getItem(KEY);
    if (saved) return saved;
  } catch (_) {}
  if (!memoryId) memoryId = newId();
  try {
    window.sessionStorage.setItem(KEY, memoryId);
  } catch (_) {}
  return memoryId;
}
