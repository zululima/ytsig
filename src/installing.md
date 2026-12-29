# Installing ytsig

What ytsig puts where for the current user, and how each part comes out again. A
coding agent such as Claude Code can install or remove it from this page, in a
clone of this repository. The command works without the button; the button needs
all of the parts below.

## Requirements

- yt-dlp, with Deno or another JavaScript runtime it supports for YouTube,
  ffmpeg and jq.
- For the button: Firefox 140 or later, and on Linux wl-clipboard in a Wayland
  session.

On Arch Linux the packages are `yt-dlp`, `deno`, `ffmpeg`, `jq` and
`wl-clipboard`. Tested on KDE Plasma 6.8 on CachyOS, with Firefox 162, yt-dlp
2026.12.12 and a paste into Signal Desktop 8.39.

On macOS, Homebrew has `yt-dlp`, which brings Deno, and `ffmpeg`. The rest comes
with the system: jq and the `timeout` command. Tested on macOS 27.3 with Firefox
162 and yt-dlp 2026.12.12. For the command in zsh, the shell macOS starts, put
the link in quotes, since zsh reads a `?` in it as a pattern.

## What goes where

| File | From | What it is |
| --- | --- | --- |
| `~/.local/bin/ytsig` | `src/ytsig`, mode 755 | The command. |
| `~/.local/bin/ytsig-copy` | `src/ytsig-copy`, mode 755 | The button's helper. Firefox starts it on each click. |
| `ytsig_copy.json`, on Linux in `/usr/lib/mozilla/native-messaging-hosts/`, on macOS in `~/Library/Application Support/Mozilla/NativeMessagingHosts/` | written as below, on Linux as root | Tells Firefox where the helper is. |
| Copy video, in Firefox | `src/copy-video-1-1.xpi`, opened in Firefox | The button, signed by Mozilla and made from `src/firefox`. |
| `~/Downloads/`, and `~/Movies/` for the button on macOS | written by ytsig | The videos. |

`ytsig_copy.json` holds the helper's full path, since Firefox does not expand
`~`:

```json
{
  "name": "ytsig_copy",
  "description": "Downloads a video and puts the file on the clipboard",
  "path": "/home/YOUR_USER_NAME/.local/bin/ytsig-copy",
  "type": "stdio",
  "allowed_extensions": ["@ytsig-copy-video"]
}
```

On macOS the path starts with `/Users/`. On Linux the file can also go in
`~/.mozilla/native-messaging-hosts/`, which needs no root. Do that only when
`~/.mozilla` is already there: a Firefox that keeps its profiles in
`~/.config/mozilla` looks for them in `~/.mozilla` once that folder exists.

On macOS the button saves in `~/Movies`, since macOS lets a helper that Firefox
starts read no other program's files in `~/Downloads` and leaves the clipboard
empty when it copies one. `YTSIG_DIR` names another folder for the command.

## What it does with your data

The button sends the video's site and id, and which video of an Instagram post
is in view, to the helper on the same computer and nothing anywhere else. yt-dlp
then downloads the video from YouTube or Instagram without signing in, so an
Instagram post that only signed-in people see does not download. Only when
YouTube asks to confirm your age does ytsig try once more with the YouTube
sign-in from Firefox. yt-dlp warns that an account it signs in with can be
banned.

## Checking it

`src/test/button.mjs` clicks the button in a Firefox of its own and reads the
clipboard. It needs Node.js, downloads real videos, and prints `all passed` at
the end. Its three parts, `watch`, `shorts` and `instagram`, each take an empty
work folder. On Linux it also needs KWin, whose hidden screen
`src/test/hidden.sh` starts:

```bash
work=$(mktemp -d) && \
  bash src/test/hidden.sh "$work" node src/test/button.mjs "$work" watch
```

On macOS Firefox runs headless and the test has a clipboard of its own:

```bash
work=$(mktemp -d) && node src/test/button.mjs "$work" watch
```

That clipboard keeps a file that macOS would drop from the real one, so after a
change to the helper also click the button in your own Firefox and paste once.

## Updating

Put the files in place again. Each click starts the helper anew, so Firefox can
stay open. A new version of the button is a new `.xpi` file to open in Firefox.

## Removing it

Remove Copy video in Firefox's add-ons page, then delete `ytsig_copy.json` from
the folder in the table above, on Linux as root, `~/.local/bin/ytsig-copy` and
`~/.local/bin/ytsig`. The videos in `~/Downloads` and `~/Movies` are yours to keep
or delete.

## License

The code is licensed under the GNU Affero General Public License, version 3
or later, in [LICENSE](../LICENSE). The README, the icons and the pictures are
licensed under CC BY-SA 4.0, in [LICENSE-PROSE](../LICENSE-PROSE).
