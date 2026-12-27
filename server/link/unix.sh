#!/bin/sh
# Oddman OS Hub link, for Mac and Linux.
# It tells your own Oddman OS how this computer is doing, and can do only the few things listed in act() below.
# It never runs commands sent to it, never reads your files, and opens nothing on your network.
# To remove it: sh ~/.oddman-hub/link.sh remove
HOST='@HOST@'; ID='@ID@'; KEY='@KEY@'
DIR="$HOME/.oddman-hub"; ME="$DIR/link.sh"; OS=$(uname -s); PLIST="$HOME/Library/LaunchAgents/com.oddman.hub.plist"; UNIT="$HOME/.config/systemd/user/oddman-hub.service"
have() { command -v "$1" >/dev/null 2>&1; }
line() { printf '%s=%s\n' "$1" "$(printf '%s' "$2" | tr -d '\r' | tr '\n' ' ' | cut -c1-200)"; }

remove() {
  case "$OS" in Darwin) rm -f "$PLIST"; rm -rf "$DIR"; launchctl remove com.oddman.hub >/dev/null 2>&1;; *) rm -f "$UNIT"; have crontab && crontab -l 2>/dev/null | grep -v oddman-hub | crontab - 2>/dev/null; rm -rf "$DIR"; have systemctl && { systemctl --user disable oddman-hub >/dev/null 2>&1; systemctl --user stop oddman-hub >/dev/null 2>&1; };; esac
  echo 'The Hub link is gone from this computer.'; exit 0
}
install() {
  umask 077; mkdir -p "$DIR" || exit 1
  if [ "$OS" = Darwin ]; then
    mkdir -p "$HOME/Library/LaunchAgents"
    cat > "$PLIST" <<P
<?xml version="1.0" encoding="UTF-8"?><!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd"><plist version="1.0"><dict><key>Label</key><string>com.oddman.hub</string><key>ProgramArguments</key><array><string>/bin/sh</string><string>$ME</string><string>run</string></array><key>RunAtLoad</key><true/><key>KeepAlive</key><true/><key>ProcessType</key><string>Background</string></dict></plist>
P
    launchctl unload "$PLIST" >/dev/null 2>&1; launchctl load "$PLIST" && echo 'Linked. This computer will appear in your Hub in a few seconds.'
  elif have systemctl && systemctl --user show-environment >/dev/null 2>&1; then
    mkdir -p "$(dirname "$UNIT")"; printf '[Unit]\nDescription=Oddman OS Hub link\n[Service]\nExecStart=/bin/sh %s run\nRestart=always\nRestartSec=5\n[Install]\nWantedBy=default.target\n' "$ME" > "$UNIT"
    systemctl --user daemon-reload; systemctl --user enable oddman-hub >/dev/null 2>&1; systemctl --user restart oddman-hub && echo 'Linked. This computer will appear in your Hub in a few seconds.'; have loginctl && loginctl enable-linger "$(id -un)" >/dev/null 2>&1
  else
    if have crontab; then { crontab -l 2>/dev/null | grep -v oddman-hub; echo "@reboot /bin/sh $ME run # oddman-hub"; } | crontab - 2>/dev/null; fi
    nohup sh "$ME" run >/dev/null 2>&1 & echo 'Linked. This computer will appear in your Hub in a few seconds.'
  fi
}

about() { # what this computer is, sent once in a while
  line os "$OS"; line host "$(hostname 2>/dev/null | sed 's/\.local$//')"
  if [ "$OS" = Darwin ]; then
    line name "$(scutil --get ComputerName 2>/dev/null)"; line model "$(system_profiler SPHardwareDataType 2>/dev/null | awk -F': ' '/Model Name/{m=$2} /Chip|Processor Name/{c=$2} END{print m (c?" · " c:"")}')"; line ver "macOS $(sw_vers -productVersion 2>/dev/null)"
  else
    m=$(cat /proc/device-tree/model 2>/dev/null | tr -d '\0'); [ -n "$m" ] || m=$(cat /sys/class/dmi/id/product_name 2>/dev/null); line model "$m"; line ver "$(. /etc/os-release 2>/dev/null; printf '%s' "${PRETTY_NAME:-Linux}")"
    c=$(cat /sys/class/dmi/id/chassis_type 2>/dev/null); line chassis "$c"
  fi
  can=''; if [ "$OS" = Darwin ]; then can='notify say open volume rest sleep'; else { have notify-send && can="$can notify"; { have spd-say || have espeak; } && can="$can say"; have xdg-open && [ -n "$DISPLAY$WAYLAND_DISPLAY" ] && can="$can open"; { have pactl || have amixer; } && can="$can volume"; have systemctl && can="$can sleep"; }; fi; line can "$can"
}
busy() { # the five busiest apps, by name only
  c=$(getconf _NPROCESSORS_ONLN 2>/dev/null || echo 1); f='pcpu= -o comm='; if [ "$OS" = Darwin ]; then set -- -Aco; else set -- -eo; fi
  { if [ "$OS" != Darwin ] && have top; then LC_ALL=C top -b -n 2 -d 1 2>/dev/null | awk '/^top -/{r++} r==2 && $1 ~ /^[0-9]+$/{print $9, $12}'; else ps "$1" $f 2>/dev/null; fi; } | awk -v c="$c" '{p=$1; $1=""; sub(/^ +/,""); gsub(/[|=]/," "); sub(/ Helper.*/,""); if($0!~/^(ps|awk|sh|top|curl|kernel_task|link.sh)$/) s[$0]+=p} END{for(n in s) if(s[n]/c>=0.5) printf "%.0f\t%s\n", s[n]/c, substr(n,1,28)}' | sort -rn | head -5 | awk -F'\t' '{printf "%s%s %s", (NR>1?"|":""), $2, $1}'
}
stats() {
  line top "$(busy)"
  if [ "$OS" = Darwin ]; then
    line cpu "$(top -l 2 -n 0 -s 1 2>/dev/null | awk '/CPU usage/{v=$7} END{gsub("%","",v); print 100-v}')"
    t=$(sysctl -n hw.memsize 2>/dev/null); line memt "$t"; line mem "$(vm_stat 2>/dev/null | awk '/page size of/{p=$8} /Pages active|Pages wired|occupied by compressor/{gsub("\\.","",$NF); s+=$NF} END{printf "%.0f", s*p}')"
    d=/System/Volumes/Data; [ -d "$d" ] || d=/; df -k "$d" 2>/dev/null | awk 'NR==2{printf "diskt=%.0f\ndisk=%.0f\n", $2*1024, ($2-$4)*1024}'
    pmset -g batt 2>/dev/null | awk 'match($0,/[0-9]+%/){b=substr($0,RSTART,RLENGTH-1); print "batt=" b} /AC Power/{print "plug=1"} /Battery Power/{print "plug=0"}'
    netstat -ibn 2>/dev/null | awk '$1 ~ /^en[0-9]+$/ && $3 ~ /Link/ && !s[$1]++ {n=NF; r+=$(n-4); t+=$(n-1)} END{printf "rx=%.0f\ntx=%.0f\n", r, t}'
    line up "$(( $(date +%s) - $(sysctl -n kern.boottime 2>/dev/null | sed 's/.*{ sec = \([0-9]*\).*/\1/') ))"
  else
    a=$(awk '/^cpu /{print $2+$3+$4+$6+$7+$8, $2+$3+$4+$5+$6+$7+$8}' /proc/stat 2>/dev/null); sleep 1; b=$(awk '/^cpu /{print $2+$3+$4+$6+$7+$8, $2+$3+$4+$5+$6+$7+$8}' /proc/stat 2>/dev/null); line cpu "$(echo "$a $b" | awk '{d=$4-$2; printf "%.1f", (d>0 ? ($3-$1)*100/d : 0)}')"
    awk '/^MemTotal/{t=$2} /^MemAvailable/{a=$2} END{printf "memt=%.0f\nmem=%.0f\n", t*1024, (t-a)*1024}' /proc/meminfo 2>/dev/null
    df -Pk / 2>/dev/null | awk 'NR==2{printf "diskt=%.0f\ndisk=%.0f\n", $2*1024, $3*1024}'
    for p in /sys/class/power_supply/BAT*; do [ -r "$p/capacity" ] && { line batt "$(cat "$p/capacity")"; case "$(cat "$p/status" 2>/dev/null)" in Discharging) line plug 0;; *) line plug 1;; esac; break; }; done
    awk -F'[: ]+' 'NR>2 && $2 !~ /^(lo|docker|br-|veth|tailscale|tun|virbr)/{r+=$3; t+=$11} END{printf "rx=%.0f\ntx=%.0f\n", r, t}' /proc/net/dev 2>/dev/null
    line up "$(cut -d. -f1 /proc/uptime 2>/dev/null)"; [ -r /sys/class/thermal/thermal_zone0/temp ] && line temp "$(awk '{printf "%.0f", $1/1000}' /sys/class/thermal/thermal_zone0/temp)"
  fi
}
seek() { # names other devices already announce on this network: printers, TVs, speakers, and Tailscale if it is here
  if [ "$OS" = Darwin ]; then
    for s in _ipp._tcp _airplay._tcp _googlecast._tcp _hap._tcp; do f=$(mktemp); dns-sd -B "$s" local. > "$f" 2>/dev/null & p=$!; sleep 3; kill "$p" 2>/dev/null; awk -v s="$s" '$2=="Add"{n=$7; for(i=8;i<=NF;i++) n=n " " $i; if(!d[n]++) print "near=" s "|" n "|on"}' "$f"; rm -f "$f"; done
  elif have avahi-browse; then for s in _ipp._tcp _airplay._tcp _googlecast._tcp _hap._tcp; do timeout 6 avahi-browse -tpk "$s" 2>/dev/null | awk -F';' -v s="$s" '$1=="+"&&!d[$4]++{n=$4; gsub(/\\032/," ",n); print "near=" s "|" n "|on"}'; done; fi
  have lpstat && lpstat -p 2>/dev/null | awk '$1=="printer"{st=/disabled/?"off":/printing/?"busy":"idle"; print "near=printer|" $2 "|" st}'
  ts=tailscale; have tailscale || ts=/Applications/Tailscale.app/Contents/MacOS/Tailscale; if have tailscale || [ -x "$ts" ]; then "$ts" status 2>/dev/null | awk '$1 ~ /^100\./{st=/offline/?"off":"on"; print "near=tailscale|" $2 "|" st "|" $4}'; fi
}
unb64() { printf '%s' "$1" | base64 -d 2>/dev/null || printf '%s' "$1" | base64 -D 2>/dev/null; }
act() { # the whole list of things it can do. Anything else is refused.
  v=$(unb64 "$2")
  case "$1" in
    notify) if [ "$OS" = Darwin ]; then osascript -e 'on run a' -e 'display notification (item 1 of a) with title "Oddman OS"' -e 'end run' -- "$v"; else notify-send -- 'Oddman OS' "$v"; fi;;
    say) if [ "$OS" = Darwin ]; then say -- "$v"; elif have spd-say; then spd-say -- "$v"; else espeak -- "$v"; fi;;
    open) case "$v" in https://*) if [ "$OS" = Darwin ]; then open "$v"; else xdg-open "$v"; fi;; *) return 1;; esac;;
    volume) case "$v" in ''|*[!0-9]*) return 1;; esac; [ "$v" -le 100 ] || return 1; if [ "$OS" = Darwin ]; then osascript -e "set volume output volume $v"; elif have pactl; then pactl set-sink-volume @DEFAULT_SINK@ "$v%"; else amixer -q set Master "$v%"; fi;;
    rest) [ "$OS" = Darwin ] && pmset displaysleepnow;;
    sleep) if [ "$OS" = Darwin ]; then pmset sleepnow; else systemctl suspend; fi;;
    *) return 1;;
  esac >/dev/null 2>&1
}
run() {
  n=0; did=''; near="$DIR/near"; : > "$near" 2>/dev/null; last=0; busy=''
  while :; do
    now=$(date +%s)
    if [ $((now - last)) -ge 900 ]; then last=$now; ( seek > "$near.new" 2>/dev/null; mv "$near.new" "$near" ) & fi
    out=$( [ $((n % 60)) -eq 0 ] && about; stats; [ $((n % 6)) -le 1 ] && { cat "$near" 2>/dev/null; [ -s "$near" ] && echo 'nearset=1'; }; [ -n "$did" ] && printf '%s\n' "$did" )
    r=$(printf '%s\n' "$out" | curl -fsS -m 50 --proto '=https,http' -H "Authorization: Bearer $ID.$KEY" -H 'Content-Type: text/plain' --data-binary @- "$HOST/hub/link" 2>/dev/null); c=$?
    if [ $c -ne 0 ]; then n=0; sleep 20; continue; fi
    n=$((n + 1)); did=''
    while IFS= read -r l; do case "$l" in bye) remove;; about) n=0;; do\ *) set -f; set -- $l; set +f; if act "$3" "$4"; then did="$did
done=$2 ok"; else did="$did
done=$2 no"; fi;; esac; done <<R
$r
R
  done
}
case "${1:-install}" in run) run;; remove) remove;; once) about; stats; seek;; *) install;; esac
