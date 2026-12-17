// Where a visitor came from, for the funnel step report: "chatgpt", "meta" or "other".
// The URL wins over cookies (the OpenAI click-id cookie lasts 30 days, so an old ChatGPT visitor
// coming back from a Meta ad counts as Meta).
export function getTrafficSource() {
  if (typeof window === "undefined") return "";
  const p = new URLSearchParams(window.location.search);
  const src = (p.get("utm_source") || "").toLowerCase();
  if (p.get("fbclid") || /facebook|instagram|^fb$|^ig$|meta/.test(src)) return "meta";
  if (p.get("oppref") || /chatgpt|openai/.test(src)) return "chatgpt";
  if (/(^|;\s*)__oppref=/.test(document.cookie)) return "chatgpt";
  return "other";
}
