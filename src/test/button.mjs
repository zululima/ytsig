// Clicks the add-on's button in a Firefox of its own, with a temporary home folder, and checks what
// lands on the clipboard. Run it on a hidden screen, so neither the window nor the clipboard is the
// user's: bash hidden.sh <work folder> node button.mjs <work folder> <part>
// with a part of watch or shorts, which can run side by side in work folders of their own. Pictures
// of each step and results.txt go to the work folder.
import { execFileSync, spawn } from "node:child_process";
import { appendFileSync, existsSync, mkdirSync, symlinkSync, writeFileSync } from "node:fs";
import { createConnection } from "node:net";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const [work, part] = process.argv.slice(2);
const src = dirname(dirname(fileURLToPath(import.meta.url)));
const home = join(work, "home");
const PORT = part === "shorts" ? 2978 : 2977;
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));
const say = (line) => { console.log(line); appendFileSync(join(work, "results.txt"), `${line}\n`); };

let failed = 0;
const check = (what, got, want) => {
  const ok = want instanceof RegExp ? want.test(got) : got === want;
  if (!ok) failed++;
  say(`${ok ? "ok  " : "FAIL"} ${what}: ${got}${ok ? "" : `, want ${want}`}`);
};

for (const dir of [".local/bin", ".mozilla/native-messaging-hosts", "Downloads", "profile"])
  mkdirSync(join(home, dir), { recursive: true });
symlinkSync(join(src, "ytsig"), join(home, ".local/bin/ytsig"));
writeFileSync(join(home, ".mozilla/native-messaging-hosts/ytsig_copy.json"), JSON.stringify({
  name: "ytsig_copy", description: "test", path: join(src, "ytsig-copy"), type: "stdio",
  allowed_extensions: ["@ytsig-copy-video"],
}));
const proxy = process.env.HTTPS_PROXY ?? process.env.https_proxy;
const prefs = {
  "browser.shell.checkDefaultBrowser": false,
  "browser.aboutwelcome.enabled": false,
  "datareporting.policy.dataSubmissionEnabled": false,
  "media.volume_scale": "0.0",
  "marionette.port": PORT,
  ...(proxy && {
    "network.proxy.type": 1, "network.proxy.ssl": new URL(proxy).hostname, "network.proxy.ssl_port": +new URL(proxy).port,
    "network.proxy.http": new URL(proxy).hostname, "network.proxy.http_port": +new URL(proxy).port,
  }),
};
writeFileSync(join(home, "profile/user.js"),
  Object.entries(prefs).map(([key, value]) => `user_pref("${key}", ${JSON.stringify(value)});`).join("\n"));

const firefox = spawn("firefox", ["--no-remote", "--profile", join(home, "profile"), "--marionette"], {
  env: { ...process.env, HOME: home, MOZ_ENABLE_WAYLAND: "1", MOZ_CRASHREPORTER_DISABLE: "1", MOZ_REMOTE_ALLOW_SYSTEM_ACCESS: "1" },
  stdio: "ignore",
});
process.on("exit", () => firefox.kill("SIGKILL"));

const socket = await (async () => {
  for (let i = 0; i < 60; i++) {
    const one = createConnection(PORT, "127.0.0.1");
    if (await new Promise((done) => { one.once("connect", () => done(true)); one.once("error", () => done(false)); })) return one;
    await sleep(500);
  }
  throw new Error("Firefox did not start");
})();
let buffer = Buffer.alloc(0), last = 0;
const calls = new Map();
socket.on("data", (data) => {
  buffer = Buffer.concat([buffer, data]);
  for (let colon; (colon = buffer.indexOf(":")) > 0;) {
    const end = colon + 1 + +buffer.subarray(0, colon);
    if (buffer.length < end) return;
    const message = JSON.parse(buffer.subarray(colon + 1, end));
    buffer = buffer.subarray(end);
    if (!Array.isArray(message)) continue;
    const [, id, error, result] = message;
    error ? calls.get(id).reject(new Error(error.message)) : calls.get(id).resolve(result);
  }
});
const call = (name, params = {}) => new Promise((resolve, reject) => {
  calls.set(++last, { resolve, reject });
  const text = JSON.stringify([0, last, name, params]);
  socket.write(`${Buffer.byteLength(text)}:${text}`);
});
const run = async (context, script, ...args) => {
  await call("Marionette:SetContext", { value: context });
  return (await call("WebDriver:ExecuteScript", { script, args, sandbox: "system" })).value;
};
const picture = async (name) => {
  await call("Marionette:SetContext", { value: "chrome" });
  const { value } = await call("WebDriver:TakeScreenshot", { full: true });
  writeFileSync(join(work, `${name}.png`), Buffer.from(value, "base64"));
};
const go = async (address) => {
  await call("Marionette:SetContext", { value: "content" });
  await call("WebDriver:Navigate", { url: address });
};
const button = () => run("chrome", `
  const one = document.getElementById("pageAction-urlbar-_ytsig-copy-video");
  if (!one || one.hidden || !one.getBoundingClientRect().width) return { shown: false };
  return { shown: true, title: one.getAttribute("tooltiptext"), icon: one.getAttribute("style") ?? "" };`);
const click = () => run("chrome", `document.getElementById("pageAction-urlbar-_ytsig-copy-video").click();`);
const settled = async (seconds) => {
  for (let i = 0; i < seconds * 4; i++) {
    const { title } = await button();
    if (/^(Copied|Not copied)/.test(title)) return title;
    await sleep(250);
  }
  return "no answer";
};
const clipboard = () => {
  try { return execFileSync("wl-paste", ["--no-newline", "--type", "text/uri-list"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim(); }
  catch { return "nothing"; }
};

await call("WebDriver:NewSession", { capabilities: { alwaysMatch: { acceptInsecureCerts: true, pageLoadStrategy: "eager" } } });
await call("Addon:Install", { path: join(src, "firefox"), temporary: true });

async function watch() {
  await go("https://www.youtube.com/");
  await sleep(2000);
  check("front page, button shown", (await button()).shown, false);

  await go("https://www.youtube.com/watch?v=1dm0opDrX5E&t=5s");
  await sleep(3000);
  check("video page, button shown", (await button()).shown, true);
  check("title before", (await button()).title, "Copy this video");
  await picture("1-ready");
  const before = Date.now();
  await click();
  await sleep(1000);
  check("title while it downloads", (await button()).title, "Downloading the video");
  await picture("2-copying");
  check("title after", await settled(90), /^Copied, paste it with Ctrl\+V: Dead Space 1 /);
  say(`     click to clipboard: ${((Date.now() - before) / 1000).toFixed(1)} s`);
  await picture("3-copied");
  const uri = clipboard();
  check("clipboard", uri, /^file:\/\/\/.*Dead%20Space%201.*1dm0opDrX5E.*\.mp4$/);
  check("the file is there", existsSync(decodeURIComponent(uri.replace("file://", ""))), true);

  const again = Date.now();
  await click();
  await sleep(300);
  check("second click, title after", await settled(90), /^Copied/);
  say(`     second click to clipboard: ${((Date.now() - again) / 1000).toFixed(1)} s`);

  // YouTube changes videos inside one page, with no load of its own.
  await run("content", `history.pushState({}, "", "/watch?v=jNQXAC9IVRw");`);
  await sleep(1500);
  check("next video in the same page, button shown", (await button()).shown, true);
  check("next video in the same page, title", (await button()).title, "Copy this video");
  await click();
  await sleep(300);
  check("next video, title after", await settled(90), /^Copied.*jNQXAC9IVRw/);
  check("next video, clipboard", clipboard(), /jNQXAC9IVRw.*\.mp4$/);

  await go("https://www.youtube.com/watch?v=aaaaaaaaaaa");
  await sleep(2000);
  await click();
  await sleep(300);
  check("a video that does not exist", await settled(90), /^Not copied: ERROR/);
  await picture("4-failed");
  check("clipboard after the failure", clipboard(), /jNQXAC9IVRw.*\.mp4$/);
}

async function shorts() {
  await go("https://www.youtube.com/shorts/hbVNV68LKy4");
  await sleep(3000);
  // YouTube asks a new profile about cookies before it shows a Short.
  await run("content", `if (location.host === "consent.youtube.com")
    [...document.querySelectorAll("button")].find((one) => /Reject all/.test(one.textContent)).click();`);
  await sleep(5000);
  check("Short, button shown", (await button()).shown, true);
  await click();
  await sleep(300);
  check("Short, title after", await settled(60), /^Copied.*hbVNV68LKy4/);
  check("Short, clipboard", clipboard(), /hbVNV68LKy4.*\.mp4$/);
  await picture("5-short");

  const { value: first } = await call("WebDriver:GetWindowHandle");
  const { handle } = await call("WebDriver:NewWindow", { type: "tab" });
  await call("WebDriver:SwitchToWindow", { handle, focus: true });
  await go("https://www.youtube.com/watch?v=jNQXAC9IVRw");
  await sleep(2000);
  await click();
  await sleep(500);
  await call("Marionette:SetContext", { value: "content" });
  await call("WebDriver:CloseWindow");
  await call("WebDriver:SwitchToWindow", { handle: first, focus: true });
  for (let i = 0; i < 80 && !/jNQXAC9IVRw/.test(clipboard()); i++) await sleep(250);
  check("tab closed while it downloads, clipboard", clipboard(), /jNQXAC9IVRw.*\.mp4$/);
  check("the other tab keeps its result", (await button()).title, /^Copied.*hbVNV68LKy4/);
}

await { watch, shorts }[part]();
say(failed ? `${failed} failed` : "all passed");
await call("Marionette:Quit", { flags: ["eForceQuit"] }).catch(() => {});
process.exit(failed ? 1 : 0);
