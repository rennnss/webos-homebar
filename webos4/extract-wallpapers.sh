#!/bin/sh
# The IPK is an ar archive. Stream its compressed data member into tar
# without requiring ar on the TV or buffering a second copy in /tmp.
set -e
ipk=$1
dest=$2
manifest=$3
folder=./usr/palm/applications/org.rawin.launcher/wallpapers
node -e '
var fs = require("fs"), file = process.argv[1], fd = fs.openSync(file, "r");
var header = Buffer.alloc ? Buffer.alloc(60) : new Buffer(60), pos = 8;
if (fs.readSync(fd, header, 0, 8, 0) !== 8 || header.toString("ascii",0,8) !== "!<arch>\n")
    throw Error("invalid IPK");
while (true) {
    if (fs.readSync(fd, header, 0, 60, pos) !== 60) throw Error("missing data.tar.gz");
    var size = Number(header.toString("ascii",48,58).trim());
    if (!(size > 0)) throw Error("invalid IPK member");
    pos += 60;
    if (header.toString("ascii",0,16).trim() === "data.tar.gz") break;
    pos += size + size % 2;
}
fs.closeSync(fd);
fs.createReadStream(file, {start:pos, end:pos+size-1}).pipe(process.stdout);
' "$ipk" | tar -xzf - -C "$dest" "$folder"
cd "$dest/$folder"
sha256sum -c "$manifest"
