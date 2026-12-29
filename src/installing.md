# Installing ytsig

What ytsig puts where for the current user, and how each part comes out again. A
coding agent such as Claude Code can install or remove it from this page, in a
clone of this repository. The command works without the button; the button needs
all of the parts below.

## Requirements

- yt-dlp, with Deno or another JavaScript runtime it supports for YouTube,
  ffmpeg and jq.
- For the button: Firefox 140 or later, and wl-clipboard in a Wayland session.

On Arch Linux the packages are `yt-dlp`, `deno`, `ffmpeg`, `jq` and
`wl-clipboard`. Tested on KDE Plasma 6.8 on CachyOS, with Firefox 162, yt-dlp
2026.12.12 and a paste into Signal Desktop 8.39.

On macOS only the command works. Homebrew has `yt-dlp`, which brings Deno, and
`ffmpeg`, and jq comes with the system. Tested on macOS 27.3 with yt-dlp
2026.12.12 and an Instagram post. In zsh, the shell macOS starts, put the link
in quotes, since zsh reads a `?` in it as a pattern.

## What goes where

| File | From | What it is |
| --- | --- | --- |
| `~/.local/bin/ytsig` | `src/ytsig`, mode 755 | The command. |
| `~/.local/bin/ytsig-copy` | `src/ytsig-copy`, mode 755 | The button's helper. Firefox starts it on each click. |
| `/usr/lib/mozilla/native-messaging-hosts/ytsig_copy.json` | written as below, as root | Tells Firefox where the helper is. |
| Copy video, in Firefox | `src/copy-video-1-0.xpi`, opened in Firefox | The button, signed by Mozilla and made from `src/firefox`. |
| `~/Downloads/` | written by ytsig | The videos. |

`ytsig_copy.json` holds the helper's full path, since Firefox does not expand
`~`:

```json
{
  "name": "ytsig_copy",
  "description": "Downloads a YouTube video and puts the file on the clipboard",
  "path": "/home/YOUR_USER_NAME/.local/bin/ytsig-copy",
  "type": "stdio",
  "allowed_extensions": ["@ytsig-copy-video"]
}
```

It can also go in `~/.mozilla/native-messaging-hosts/`, which needs no root. Do
that only when `~/.mozilla` is already there: a Firefox that keeps its profiles
in `~/.config/mozilla` looks for them in `~/.mozilla` once that folder exists.

## What it does with your data

The button sends the video's id to the helper on the same computer and nothing
anywhere else. yt-dlp then downloads the video from YouTube without signing in.
Only when YouTube asks to confirm your age does ytsig try once more with the
YouTube sign-in from Firefox. yt-dlp warns that an account it signs in with can
be banned.

## Checking it

`src/test/button.mjs` clicks the button in a Firefox of its own and reads the
clipboard, on a hidden KWin screen that `src/test/hidden.sh` starts. It needs
Node.js and KWin, downloads real videos, and prints `all passed` at the end. Its
two parts, `watch` and `shorts`, each take an empty work folder:

```bash
work=$(mktemp -d) && \
  bash src/test/hidden.sh "$work" node src/test/button.mjs "$work" watch
```

## Updating

Put the files in place again. Each click starts the helper anew, so Firefox can
stay open. A new version of the button is a new `.xpi` file to open in Firefox.

## Removing it

Remove Copy video in Firefox's add-ons page, then delete
`/usr/lib/mozilla/native-messaging-hosts/ytsig_copy.json` as root,
`~/.local/bin/ytsig-copy` and `~/.local/bin/ytsig`. The videos in `~/Downloads`
are yours to keep or delete.

## License

The code is licensed under the GNU Affero General Public License, version 3
or later, in [LICENSE](../LICENSE). The README, the icons and the pictures are
licensed under CC BY-SA 4.0, in [LICENSE-PROSE](../LICENSE-PROSE).
