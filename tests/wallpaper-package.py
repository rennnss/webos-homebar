"""Run after tools/build.py. Check the actual release without touching a TV."""
import hashlib
import json
import os
from pathlib import Path
import subprocess
import tarfile
import tempfile

ROOT = Path(__file__).resolve().parents[1]
archive = ROOT / "dist/rawin-launcher.tar.gz"
with tempfile.TemporaryDirectory() as tmp:
    work = Path(tmp)
    with tarfile.open(archive) as tar:
        assert not any("/ui/wallpapers/" in p for p in tar.getnames())
        tar.extractall(work, filter="data")
    bundle = work / "rawin-launcher"
    ipk, = (bundle / "webos10").glob("*.ipk")
    stage = work / "stage"
    stage.mkdir()
    manifest = bundle / "webos4/wallpapers.sha256"
    extract = ["sh", bundle / "webos4/extract-wallpapers.sh", ipk, stage, manifest]
    subprocess.run(extract, check=True)
    media = stage / "usr/palm/applications/org.rawin.launcher/wallpapers"
    originals = ROOT / "ui/wallpapers"
    assert sorted(p.name for p in media.iterdir()) == sorted(
        p.name for p in originals.iterdir() if p.suffix in (".jpg", ".mp4"))
    for file in media.iterdir():
        assert file.read_bytes() == (originals / file.name).read_bytes()
    manifest.write_text("0" * 64 + manifest.read_text()[64:])
    assert subprocess.run(extract, capture_output=True).returncode != 0
    print("PASS single media copy, unchanged IPK assets, Home panel extraction, bad checksum rejected")

    # Redirect update state, release metadata and network into this fixture.
    script = bundle / "update.sh"
    script.write_text(script.read_text().replace("WORK=/tmp/rawin-launcher-update", 'WORK="$PWD/update-fixture"'))
    env = dict(os.environ, PATH=str(work) + ":" + os.environ["PATH"])
    curl = work / "curl"
    curl.write_text("""#!/bin/sh
for url do :; done
echo "$url" >> urls
case "$url" in
    */latest) cat stable ;;
    *per_page=10) cat beta ;;
    https://example.invalid/package) cat rawin-launcher.tar.gz ;;
    *) exit 1 ;;
esac
""")
    curl.chmod(0o755)
    version = (bundle / "VERSION").read_text().strip()
    asset = dict(name=archive.name, size=archive.stat().st_size,
                 browser_download_url="https://example.invalid/package",
                 digest="sha256:" + hashlib.sha256(archive.read_bytes()).hexdigest())
    release = dict(tag_name="v" + version, assets=[asset])
    (work / "stable").write_text(json.dumps(release))
    (work / "beta").write_text(json.dumps([dict(release, prerelease=True)]))
    (work / archive.name).symlink_to(archive)

    def update(*args):
        return json.loads(subprocess.check_output(["sh", script, *args], env=env, cwd=work))

    assert update("check", "stable")["ok"]
    assert update("check", "test")["prerelease"]
    api = "https://api.github.com/repos/rennnss/webos-homebar/releases"
    assert (work / "urls").read_text().splitlines() == [api + "/latest", api + "?per_page=10"]
    df = work / "df"
    df.write_text("#!/bin/sh\necho header\necho disk 100 99 1 99% /tmp\n")
    df.chmod(0o755)
    assert "KiB free" in update("download")["error"]
    assert len((work / "urls").read_text().splitlines()) == 2
    df.unlink()
    assert update("download")["ok"]
    print("PASS fork stable/beta, low-space refusal before transfer and verified offline download")
