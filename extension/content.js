// content.js - fallback message listener
chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.action !== "extract") return;
  // Forward to the popup-style extraction
  sendResponse({ jobs: [], source: "", error: "Please use the popup to extract jobs" });
  return true;
});