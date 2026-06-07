/* Toolbar-button handler. Clicking the Mochi icon (re)injects the content script
   into the active tab — useful for tabs opened before install, or after you've
   hidden Mochi with the × button. No-ops harmlessly if Mochi is already there. */
chrome.action.onClicked.addListener(async (tab) => {
  if (!tab.id || !tab.url || /^(chrome|edge|about|chrome-extension|https:\/\/chrome\.google\.com\/webstore)/.test(tab.url)) {
    return; // can't inject into browser/internal pages
  }
  try {
    await chrome.scripting.insertCSS({ target: { tabId: tab.id }, files: ["content.css"] });
  } catch (_) { /* css may already be present */ }
  try {
    await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ["content.js"] });
  } catch (e) {
    console.warn("Mochi could not be summoned on this page:", e.message);
  }
});
