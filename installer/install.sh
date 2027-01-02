#!/bin/sh
# Installs or updates Crate on a Linux NAS or server that runs Docker. Everything it needs is inside this one file.
#   On a Mac: double-click it. It asks for the NAS's address and does the rest over SSH.
#   On the NAS itself: sh "Install Crate.command"
# To choose instead of being asked, set CRATE_DIR, CRATE_PORT or CRATE_PASSWORD first.
# Made by scripts/build-installer.sh; the app's files follow the last line.
set -u
VERSION=@VERSION@
REPO=jmbullard25/crate # what an installed Crate keeps itself the same as
PAYLOAD_LINE=@PAYLOAD_LINE@

say() { printf '%s\n' "$*"; }
step() { printf '\n==> %s\n' "$*"; }
die() { printf '\nCrate was not installed: %s\n' "$*" >&2; exit 1; }

# ask "Question" "default" -> $REPLY
ask() {
  if [ -n "$2" ]; then printf '%s [%s]: ' "$1" "$2"; else printf '%s: ' "$1"; fi
  IFS= read -r REPLY || die "no answer was given."
  [ -n "$REPLY" ] || REPLY=$2
}

yes_no() { # yes_no "Question" y|n: the default
  if [ "$2" = y ]; then ask "$1 (y/n)" y; else ask "$1 (y/n)" n; fi
  case $REPLY in [Yy]*) return 0 ;; *) return 1 ;; esac
}

# ---------------------------------------------------------------- on a Mac

on_mac() {
  say "Crate installer (version $VERSION)"
  say ""
  say "This puts Crate on your NAS. You need its address, and a user on it who is an administrator."
  say "SSH has to be turned on in the NAS's settings (usually under Terminal). You can turn it off again afterwards."
  say ""
  ask "NAS address, such as 192.168.1.20" ""
  host=$REPLY
  case $host in "" | -* | *[!A-Za-z0-9._:-]*) die "that doesn't look like an address." ;; esac
  ask "User name on the NAS" ""
  user=$REPLY
  case $user in "" | -*) die "a user name is needed." ;; esac
  ask "SSH port" 22
  ssh_port=$REPLY
  case $ssh_port in "" | *[!0-9]*) die "the SSH port has to be a number." ;; esac

  # One connection for every step, so the NAS asks for its password once.
  tmp=$(mktemp -d /tmp/crate.XXXXXX) || die "couldn't make a temporary folder."
  remote=
  cleanup() {
    [ -z "$remote" ] || on_nas "rm -rf '$remote'" 2>/dev/null
    ssh -o ControlPath="$tmp/s" -O exit "$host" 2>/dev/null
    rm -rf "$tmp"
  }
  trap cleanup EXIT
  trap 'exit 1' HUP INT TERM
  on_nas() { ssh -o ControlPath="$tmp/s" -p "$ssh_port" -l "$user" "$host" "$@"; }

  step "Connecting to $host (type your NAS password if asked; nothing shows as you type)"
  ssh -o ControlMaster=yes -o ControlPath="$tmp/s" -o ControlPersist=yes -o ConnectTimeout=15 \
    -p "$ssh_port" -l "$user" "$host" true ||
    die "couldn't sign in to $user@$host. Check the address, the name and the password, and that SSH is on."
  remote=$(on_nas 'mktemp -d /tmp/crate-install.XXXXXX') || die "couldn't write to the NAS."
  case $remote in /tmp/crate-install.*) ;; *) remote=; die "the NAS gave an unexpected answer." ;; esac
  # shellcheck disable=SC2002
  on_nas "cat > '$remote/install.sh'" < "$0" || die "couldn't copy the installer to the NAS."

  ssh -t -o ControlPath="$tmp/s" -p "$ssh_port" -l "$user" "$host" \
    "CRATE_RESULT='$remote/port' CRATE_HOST='$host' sh '$remote/install.sh'" || exit 1
  port=$(on_nas "cat '$remote/port'" 2>/dev/null)
  case $port in "" | *[!0-9]*) ;; *) open "http://$host:$port" ;; esac
}

# ---------------------------------------------------------------- on the NAS

docker_missing() {
  # A NAS has its own Docker package; another one beside it breaks things. /volume1 covers UGREEN, Synology and Asustor.
  if [ -d /volume1 ] || [ -d /etc.defaults ] || [ -f /etc/config/qpkg.conf ] || [ -d /boot/config/plugins ] || [ -d /etc/ix-apps ]; then
    die "Docker isn't installed. Install it from the NAS's app store (Docker, Container Manager or Container Station), then run this again."
  fi
  say "Docker isn't installed on this computer."
  say "If this is a NAS with its own app store, answer n and install Docker from there."
  yes_no "Install Docker now, with the official script from get.docker.com?" n ||
    die "it needs Docker. Install it, then run this again."
  as_root
  script=$work/get-docker.sh
  if command -v curl >/dev/null; then curl -fsSL https://get.docker.com -o "$script"
  else wget -qO "$script" https://get.docker.com; fi || die "couldn't download Docker's installer."
  sh "$script" || die "Docker's installer failed; see above."
  if command -v systemctl >/dev/null; then systemctl enable --now docker; fi
}

as_root() {
  [ "$(id -u)" = 0 ] && return
  command -v sudo >/dev/null || die "this user may not use Docker or write to that folder. Run it as an administrator."
  step "Administrator rights are needed (type your NAS password if asked)"
  rm -rf "$work"
  exec sudo env CRATE_DIR="${CRATE_DIR:-}" CRATE_PORT="${CRATE_PORT:-}" CRATE_PASSWORD="${CRATE_PASSWORD:-}" \
    CRATE_RESULT="${CRATE_RESULT:-}" CRATE_HOST="${CRATE_HOST:-}" sh "$0"
}

port_used() {
  hex=$(printf ':%04X' "$1")
  cat /proc/net/tcp /proc/net/tcp6 2>/dev/null | awk -v p="$hex" '$4 == "0A" && substr($2, length($2) - 4) == p { f = 1 } END { exit !f }'
}

time_zone() {
  tz=$(readlink /etc/localtime 2>/dev/null | sed -n 's|.*zoneinfo/||p')
  [ -n "$tz" ] || tz=$(head -n 1 /etc/timezone 2>/dev/null)
  case $tz in "" | *[!A-Za-z0-9/_+-]*) tz=UTC ;; esac
  say "$tz"
}

choose_password() {
  password=${CRATE_PASSWORD:-}
  if [ -z "$password" ]; then
    say ""
    say "Choose a password for Crate. Each device asks for it once. Nothing shows as you type."
  fi
  while :; do
    if [ -z "${CRATE_PASSWORD:-}" ]; then
      trap 'stty echo 2>/dev/null; exit 1' HUP INT TERM
      stty -echo 2>/dev/null
      printf 'Password: '; IFS= read -r password || password=
      printf '\nThe same again: '; IFS= read -r again || { stty echo 2>/dev/null; die "no password was given."; }
      stty echo 2>/dev/null; printf '\n'
      [ "$password" = "$again" ] || { say "Those weren't the same. Try again."; continue; }
    fi
    # .env keeps it between single quotes
    case $password in
      *[\'\\]*) problem="It can't contain ' or \\." ;;
      ????????*) return ;;
      *) problem="Use at least 8 characters." ;;
    esac
    [ -z "${CRATE_PASSWORD:-}" ] || die "CRATE_PASSWORD: $problem"
    say "$problem"
  done
}

put_files() { # put_files from to: the app's own files, never the data, the password or the compose file
  for f in web server Dockerfile .dockerignore; do
    rm -rf "${2:?}/$f" || return 1
    [ ! -e "$1/$f" ] || cp -R "$1/$f" "$2/$f" || return 1
  done
}

# Without its own settings: Compose would use those, even empty ones, over what .env says
start() { (unset CRATE_PASSWORD CRATE_PORT CRATE_UPDATES; cd "$dir" && $compose up -d --build --no-deps crate); }

healthy() {
  n=0
  while [ $n -lt 30 ]; do
    docker exec crate wget -qO- http://127.0.0.1:8765/api/info 2>/dev/null | grep -q crate-server && return
    n=$((n + 1)); sleep 1
  done
  return 1
}

# Can the new container see the repository? A private one needs a token, which stays in Crate's data folder.
follow_github() {
  [ -n "$(docker exec crate printenv CRATE_UPDATES)" ] || return 0
  step "Checking automatic updates"
  asked=
  while :; do
    answer=$(docker exec crate python server/run.py --check)
    case $answer in
      ok) say "On. Crate looks for a new version on GitHub every 5 minutes and installs it by itself."; return ;;
      refused) ;;
      *) say "GitHub can't be reached right now. Crate keeps trying by itself."; return ;;
    esac
    [ -z "$asked" ] || say "GitHub didn't accept that key."
    asked=1
    say "Crate's code on GitHub is private, so this NAS needs a key that can read it: a fine-grained token for"
    say "$REPO with read-only access to Contents. Paste it here; nothing shows. Or press Return to skip."
    trap 'stty echo 2>/dev/null; exit 1' HUP INT TERM
    stty -echo 2>/dev/null
    printf 'GitHub key: '; IFS= read -r token || token=
    stty echo 2>/dev/null; printf '\n'
    if [ -z "$token" ]; then
      say "Skipped: Crate stays on this version until you run the installer again and paste a key."
      return
    fi
    printf '%s\n' "$token" | docker exec -i crate sh -c 'umask 077; cat > /data/github-token'
  done
}

on_linux() {
  # A NAS often keeps docker where a remote or sudo session doesn't look
  PATH=$PATH:/usr/local/bin:/usr/bin:/usr/sbin:/sbin:/var/packages/ContainerManager/target/usr/bin:/var/packages/Docker/target/usr/bin
  for p in /share/*/.qpkg/container-station/bin; do [ ! -d "$p" ] || PATH=$PATH:$p; done
  export PATH
  umask 022
  work=$(mktemp -d /tmp/crate-work.XXXXXX) || die "couldn't make a temporary folder."
  trap 'rm -rf "$work"' EXIT
  trap 'exit 1' HUP INT TERM

  say "Crate installer (version $VERSION)"
  command -v docker >/dev/null || docker_missing
  if ! docker info >/dev/null 2>&1; then
    as_root
    die "Docker is installed but isn't running. Start it, then run this again."
  fi
  if docker compose version >/dev/null 2>&1; then compose="docker compose"
  elif command -v docker-compose >/dev/null; then compose="docker-compose"
  else die "Docker Compose is missing. Update Docker, or add its Compose plugin, then run this again."; fi

  # Is Crate here already?
  update=
  added=
  if docker inspect crate >/dev/null 2>&1; then
    dir=$(docker inspect -f '{{index .Config.Labels "com.docker.compose.project.working_dir"}}' crate)
    service=$(docker inspect -f '{{index .Config.Labels "com.docker.compose.service"}}' crate)
    if [ "$service" != crate ] || [ ! -f "$dir/server/crate_server.py" ]; then
      die "there's already a container named crate that this installer didn't make. Rename or remove it first."
    fi
    [ ! -e "$dir/.git" ] || die "Crate in $dir runs from a copy of its repository. Update it there with git."
    update=1
  else
    dir=${CRATE_DIR:-}
    if [ -z "$dir" ]; then
      for d in /volume1/docker /volume2/docker /share/Container /mnt/user/appdata /opt; do
        if [ -d "$d" ]; then dir=$d/crate; break; fi
      done
      ask "Folder for Crate and your collection" "${dir:-$HOME/crate}"
      dir=$REPLY
    fi
    case $dir in /*[!/]*) ;; *) die "the folder has to be a full path, such as /volume1/docker/crate." ;; esac
    if [ -f "$dir/data/crate.db" ] && [ -f "$dir/server/crate_server.py" ]; then
      update=1 # its container was removed, but the collection is there
    elif [ -d "$dir" ] && [ -n "$(ls -A "$dir" 2>/dev/null)" ]; then
      die "$dir already has something else in it. Choose an empty or new folder."
    fi
  fi
  CRATE_DIR=$dir

  parent=$dir
  while [ ! -e "$parent" ]; do parent=$(dirname "$parent"); done
  [ -w "$parent" ] || as_root

  tail -n +"$PAYLOAD_LINE" "$0" | tar -xzf - -C "$work" 2>/dev/null &&
    [ -f "$work/crate/server/crate_server.py" ] || die "this installer file is damaged. Download it again."
  new=$work/crate

  if [ "$update" ]; then
    say ""
    say "Crate is already in $dir. Your collection, password and settings stay as they are."
    yes_no "Update it to version $VERSION?" y || { say "Nothing was changed."; exit 0; }
    step "Saving a copy of your collection first"
    if [ -f "$dir/data/crate.db" ]; then
      if [ "$(docker inspect -f '{{.State.Running}}' crate 2>/dev/null)" = true ]; then
        copy=before-update-$(date +%Y-%m-%d-%H%M%S).db
        docker exec crate python -c 'import os, sqlite3, sys
os.makedirs("/data/backups", exist_ok=True)
sqlite3.connect("/data/crate.db").execute("VACUUM INTO ?", ("/data/backups/" + sys.argv[1],))' "$copy" ||
          die "couldn't copy your collection, so nothing was changed. Is the disk full?"
        say "Saved as data/backups/$copy"
      else
        say "Crate isn't running, so its files are left alone. Its daily copies are in data/backups."
      fi
    fi
    mkdir -p "$dir/previous" && put_files "$dir" "$dir/previous" && put_files "$new" "$dir" ||
      die "couldn't write to $dir."
    # A compose file may have been changed for this NAS, so it's never replaced. One from before automatic updates
    # gets a small file beside it that turns them on.
    if ! cat "$dir"/compose*.y*ml "$dir"/docker-compose*.y*ml 2>/dev/null | grep -q CRATE_UPDATES; then
      override=$dir/compose.override.yaml
      for f in "$dir"/docker-compose.y*ml; do [ ! -f "$f" ] || override=$dir/docker-compose.override.yaml; done
      if ls "$dir"/*compose.override.y*ml >/dev/null 2>&1; then
        say "To turn on automatic updates, add CRATE_UPDATES: $REPO to the environment in your compose override file."
      elif yes_no "Should Crate keep itself up to date from GitHub from now on?" y; then
        added=$override
        printf 'services:\n  crate:\n    environment:\n      CRATE_UPDATES: %s\n' "$REPO" > "$override" || die "couldn't write to $dir."
      fi
    fi
  else
    port=${CRATE_PORT:-}
    if [ -z "$port" ]; then
      port=8765
      while port_used $port; do port=$((port + 1)); done
    fi
    case $port in *[!0-9]*) die "CRATE_PORT has to be a number." ;; esac
    ! port_used "$port" || die "port $port is already in use."
    say "Folder: $dir"
    say "Port:   $port"
    choose_password
    mkdir -p "$dir/data" && put_files "$new" "$dir" && cp "$new/compose.yaml" "$dir/" || die "couldn't write to $dir."
    (umask 077; printf "CRATE_PASSWORD='%s'\nCRATE_PORT=%s\nTZ=%s\nCRATE_UPDATES=%s\n" "$password" "$port" "$(time_zone)" "$REPO" > "$dir/.env") ||
      die "couldn't write to $dir."
  fi
  # Made through sudo: hand the folder to the person who ran it. The server's own files in data stay as they are.
  if [ -n "${SUDO_UID:-}" ]; then
    for f in "$dir" "$dir"/* "$dir/.env" "$dir/.dockerignore"; do
      case $f in */data) ;; "$dir") chown "$SUDO_UID:$SUDO_GID" "$f" ;; *) [ ! -e "$f" ] || chown -R "$SUDO_UID:$SUDO_GID" "$f" ;; esac
    done
  fi

  step "Building and starting Crate (the first time takes a few minutes)"
  if ! start || ! healthy; then
    docker logs --tail 20 crate 2>&1
    if [ "$update" ]; then
      step "That didn't work. Putting the previous version back"
      [ -z "$added" ] || rm -f "$added"
      put_files "$dir/previous" "$dir" && start && healthy &&
        die "the new version didn't start, so the previous one is running again. Your collection is untouched."
      die "the previous version didn't start either. Your collection is safe in $dir/data."
    fi
    # The folder was new or empty, so nothing of yours is in it
    docker rm -f crate >/dev/null 2>&1
    rm -rf "$dir"
    die "it didn't start; the reason should be above. Everything it made was removed, so you can run this again."
  fi

  follow_github

  address=$(docker port crate 8765 | head -n 1)
  port=${address##*:}
  host=${CRATE_HOST:-$(hostname -I 2>/dev/null | awk '{ print $1 }')}
  step "Crate is running (version $VERSION)"
  case $address in
    127.* | "") say "Open it at the same address as before." ;;
    *)
      [ -z "${CRATE_RESULT:-}" ] || say "$port" > "$CRATE_RESULT"
      say "Open http://${host:-<your NAS>}:$port on any phone, tablet or computer at home and enter the password."
      say ""
      say "To add it to a phone's home screen or scan barcodes with the camera, it needs an https address."
      say "Your NAS's reverse proxy can give it one, or, if the NAS is on Tailscale:"
      say "  tailscale serve --bg --https=8447 http://127.0.0.1:$port"
      ;;
  esac
  say "Your collection is in $dir/data."
}

case $(uname -s) in
  Darwin) on_mac ;;
  Linux) on_linux ;;
  *) die "run this on a Mac or on the NAS." ;;
esac
exit
