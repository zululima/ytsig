#!/usr/bin/env bash

# hidden.sh WORK COMMAND...: runs COMMAND on a KWin screen of its own that nothing shows, with its own
# clipboard and a D-Bus that starts no services, so no desktop portal comes up and crashes there.

set -euo pipefail
work=$1
shift
mkdir -p "$work"/{config,data,cache,state}
mkdir -p -m 700 "$work/run"
cat > "$work/dbus.conf" <<'EOF'
<!DOCTYPE busconfig PUBLIC "-//freedesktop//DTD D-Bus Bus Configuration 1.0//EN"
 "http://www.freedesktop.org/standards/dbus/1.0/busconfig.dtd">
<busconfig>
  <type>session</type>
  <listen>unix:tmpdir=/tmp</listen>
  <policy context="default">
    <allow send_destination="*" eavesdrop="true"/>
    <allow eavesdrop="true"/>
    <allow own="*"/>
  </policy>
</busconfig>
EOF
printf '#!/bin/bash\n%s >%q 2>&1\necho "exit $?" >>%q\n' \
  "${*@Q}" "$work/output.txt" "$work/output.txt" > "$work/steps.sh"
chmod +x "$work/steps.sh"
env -u DISPLAY -u WAYLAND_DISPLAY -u XDG_ACTIVATION_TOKEN -u DBUS_SESSION_BUS_ADDRESS \
  XDG_RUNTIME_DIR="$work/run" XDG_CONFIG_HOME="$work/config" XDG_DATA_HOME="$work/data" \
  XDG_CACHE_HOME="$work/cache" XDG_STATE_HOME="$work/state" \
  timeout "${LIMIT:-200}" dbus-run-session --config-file="$work/dbus.conf" -- \
  kwin_wayland --virtual --no-lockscreen --no-global-shortcuts --width 1440 --height 900 \
  --socket hidden --exit-with-session "$work/steps.sh" >"$work/kwin.txt" 2>&1 || true
cat "$work/output.txt"
