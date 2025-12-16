const sanitizeText = (value: string | null | undefined) =>
  (value ?? "").replace(/\s+/g, " ").trim();

const collectPageSnapshot = () => {
  const selection = sanitizeText(window.getSelection()?.toString());
  const headings = Array.from(
    document.querySelectorAll<HTMLElement>("h1, h2, [data-product-name]"),
  )
    .map((node) => sanitizeText(node.textContent))
    .filter(Boolean)
    .slice(0, 5);

  const description = sanitizeText(document.body?.innerText?.slice(0, 800));

  return {
    url: window.location.href,
    title: document.title,
    selection,
    headings,
    description,
  };
};

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === "COLLECT_PRODUCT_INFO") {
    sendResponse({ snapshot: collectPageSnapshot(), receivedAt: Date.now() });
  }
});
