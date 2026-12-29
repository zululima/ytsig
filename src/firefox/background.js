const copying = new Set(); // tabs with a download running
const answered = new Map(); // tab to the video its button last gave a result for
const paste = browser.runtime.getPlatformInfo().then(({ os }) => (os === "mac" ? "Cmd+V" : "Ctrl+V"));

const videoIn = (address) => {
  const { hostname, pathname, searchParams } = new URL(address);
  if (hostname === "www.instagram.com") {
    const id = pathname.match(/\/(?:p|reels?)\/([^/]+)/)?.[1];
    return { site: "instagram", id, slide: searchParams.get("img_index") ?? "1" };
  }
  return { site: "youtube", id: pathname.startsWith("/shorts/") ? pathname.split("/")[2] : searchParams.get("v") };
};
const nameOf = (address) => Object.values(videoIn(address)).join(" ");

// The tab may have been closed while the video downloaded.
const show = (tabId, icon, title) =>
  Promise.all([
    browser.pageAction.setIcon({ tabId, path: `icons/${icon}.svg` }),
    browser.pageAction.setTitle({ tabId, title }),
  ]).catch(() => {});

browser.pageAction.onClicked.addListener(async ({ id: tabId, url }) => {
  if (copying.has(tabId)) return;
  copying.add(tabId);
  show(tabId, "copying", "Downloading the video");
  const reply = await browser.runtime
    .sendNativeMessage("ytsig_copy", videoIn(url))
    .catch(({ message }) => ({ error: message }));
  copying.delete(tabId);
  answered.set(tabId, nameOf(url));
  if (reply.file) show(tabId, "copied", `Copied, paste it with ${await paste}: ${reply.file.split("/").pop()}`);
  else show(tabId, "failed", `Not copied: ${reply.error}`);
});

// Both sites go from one video to the next without loading a page, so the last result would stay.
browser.tabs.onUpdated.addListener((tabId, { url }) => {
  if (!url || !answered.has(tabId) || copying.has(tabId) || nameOf(url) === answered.get(tabId)) return;
  answered.delete(tabId);
  show(tabId, "ready", "Copy this video");
}, { properties: ["url"] });

browser.tabs.onRemoved.addListener((tabId) => answered.delete(tabId));
