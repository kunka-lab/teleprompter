"""Repackage pinned Alpha Cephei ZIPs in vosk-browser's model/ tar format."""

import gzip
import hashlib
import json
from pathlib import Path
import subprocess
import sys
import tarfile
import tempfile
import zipfile

ROOT = Path(__file__).resolve().parents[1]
MODELS = json.loads((ROOT / "src/models.json").read_text())
OUTPUT = ROOT / "static/models"


def repackage(archive, bundle, name):
    with (zipfile.ZipFile(archive) as source, bundle.open("wb") as file,
          gzip.GzipFile(filename="", mode="wb", fileobj=file, mtime=0, compresslevel=4) as compressed,
          tarfile.open(fileobj=compressed, mode="w", format=tarfile.USTAR_FORMAT) as target):
        directories = {parent for entry in source.infolist()
                       for parent in Path(entry.filename).relative_to(name).parents}
        for directory in sorted(directories):
            folder = tarfile.TarInfo(str(Path("model") / directory))
            folder.type = tarfile.DIRTYPE
            folder.mode = 0o755
            target.addfile(folder)
        for entry in source.infolist():
            path = Path(entry.filename).relative_to(name)
            if entry.is_dir():
                continue
            info = tarfile.TarInfo(f"model/{path}")
            info.size = entry.file_size
            with source.open(entry) as data:
                target.addfile(info, data)


def prepare(model):
    name = model["name"]
    OUTPUT.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=ROOT, prefix=".model-") as temp:
        archive = Path(temp) / f"{name}.zip"
        url = f"https://alphacephei.com/vosk/models/{name}.zip"
        print(f"Preparing {name}", flush=True)
        subprocess.run(["curl", "-fsSL", "--retry", "3", "-o", archive, url], check=True)
        if (archive.stat().st_size != model["bytes"] or
                hashlib.sha256(archive.read_bytes()).hexdigest() != model["sha256"]):
            raise ValueError(f"Unverified model: {name}")

        bundle = Path(temp) / f"{name}.tar.gz"
        repackage(archive, bundle, name)
        bundle.replace(OUTPUT / bundle.name)


if __name__ == "__main__":
    for language in sys.argv[1:] or MODELS:
        prepare(MODELS[language])
