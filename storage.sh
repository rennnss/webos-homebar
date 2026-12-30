# POSIX shell, sourced by both installers and the updater. Use the nearest
# existing parent on a first install. df -P keeps the device on one line.
require_space() {
    space_dir=$1
    while [ ! -d "$space_dir" ]; do
        space_dir=${space_dir%/*}
        [ -n "$space_dir" ] || space_dir=/
    done
    available_kib=$(df -Pk "$space_dir" | awk 'NR == 2 { print $4 }')
    case "$available_kib" in ''|*[!0-9]*) fail "cannot check free space on $space_dir";; esac
    [ "$available_kib" -ge "$2" ] || fail "need $2 KiB free on $space_dir, found $available_kib KiB"
}
