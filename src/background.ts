chrome.runtime.onInstalled.addListener(() => {
  console.log("WYA Collector background worker installed");
});

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (message?.type === "PING_WORKER") {
    sendResponse({ ok: true });
  }
});
