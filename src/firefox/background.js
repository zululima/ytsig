const copying = new Set(); // tabs with a download running
const answered = new Map(); // tab to the video its button last gave a result for

const videoId = (address) => {
  const { pathname, searchParams } = new URL(address);
  return pathname.startsWith("/shorts/") ? pathname.split("/")[2] : searchParams.get("v");
};

// The tab may have been closed while the video downloaded.
const show = (tabId, icon, title) =>
  Promise.all([
    browser.pageAction.setIcon({ tabId, path: `icons/${icon}.svg` }),
    browser.pageAction.setTitle({ tabId, title }),
  ]).catch(() => {});

browser.pageAction.onClicked.addListener(async ({ id: tabId, url }) => {
  if (copying.has(tabId)) return;
  const id = videoId(url);
  copying.add(tabId);
  show(tabId, "copying", "Downloading the video");
  const reply = await browser.runtime
    .sendNativeMessage("ytsig_copy", { id })
    .catch(({ message }) => ({ error: message }));
  copying.delete(tabId);
  answered.set(tabId, id);
  if (reply.file) show(tabId, "copied", `Copied, paste it with Ctrl+V: ${reply.file.split("/").pop()}`);
  else show(tabId, "failed", `Not copied: ${reply.error}`);
});

// YouTube goes from one video to the next without loading a page, so the last result would stay.
browser.tabs.onUpdated.addListener((tabId, { url }) => {
  if (!url || !answered.has(tabId) || copying.has(tabId) || videoId(url) === answered.get(tabId)) return;
  answered.delete(tabId);
  show(tabId, "ready", "Copy this video");
}, { properties: ["url"] });

browser.tabs.onRemoved.addListener((tabId) => answered.delete(tabId));
