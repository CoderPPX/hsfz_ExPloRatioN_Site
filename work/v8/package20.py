"""Package a saved Unity project and/or the Windows player with the Python standard library."""
from pathlib import Path
from tempfile import NamedTemporaryFile
from zipfile import ZIP_DEFLATED, ZipFile
import argparse
import hashlib
import re

BASE = Path(__file__).resolve().parent
ROOT = BASE.parents[1]
OUTPUT = ROOT / "outputs" / "校园复原版"
PROJECT = BASE / "ShipaiUnity"
WINDOWS = BASE / "ShipaiWindows"
PROJECT_FOLDERS = ("Assets", "Packages", "ProjectSettings", "Tools")
PROJECT_FILES = ("README.md", "THREE-LICENSE.txt", "Open-Unity.cmd")


def require(path):
    if not path.is_file() or path.stat().st_size == 0:
        raise FileNotFoundError(f"Missing build input: {path}")
    if not path.resolve().is_relative_to(ROOT):
        raise ValueError(f"External path rejected: {path}")
    with path.open("rb") as f:
        if f.read(44).startswith(b"version https://git-lfs.github.com/spec/v1"):
            raise ValueError(f"Fetch the full file before packaging: {path}")


def include(rel, project):
    if any(part.startswith(".") or part in {"node_modules", "__pycache__"} for part in rel.parts):
        return False
    if rel.suffix.lower() in {".keystore", ".jks", ".key", ".pem", ".p12", ".pfx", ".log", ".tmp", ".pdb", ".ilk"}:
        return False
    if project:
        return rel.parts[0] in PROJECT_FOLDERS
    if any(tag in str(rel) for tag in ("DoNotShip", "BurstDebug", "BackUpThisFolder")):
        return False
    return rel.parts[0] in {"D3D12", "MonoBleedingEdge", "Shipai_Data", "Shipai.exe", "UnityCrashHandler64.exe"} or (
        len(rel.parts) == 1 and rel.suffix.lower() == ".dll"
    )


def pack(src, paths):
    for rel in paths:
        require(src / rel)
    if not OUTPUT.resolve().is_relative_to(ROOT):
        raise ValueError("Output directory outside checkout")
    OUTPUT.mkdir(parents=True, exist_ok=True)
    dest = OUTPUT / f"{src.name}.zip"
    files = []
    roots = [src / part for part in PROJECT_FOLDERS] if src == PROJECT else [src]
    for folder in roots:
        files.extend(p for p in folder.rglob("*") if p.is_file() and include(p.relative_to(src), src == PROJECT))
    if src == PROJECT:
        # Never package a keystore location or custom signing configuration.
        prefs = (src / "ProjectSettings/ProjectSettings.asset").read_text(encoding="utf-8")
        if re.search(r"(?im)^[ \t]*(?:AndroidKey(?:store|alias)Name:[ \t]*\S|androidUseCustomKeystore:[ \t]*1)", prefs):
            raise ValueError("Package a clean project with local Android signing settings removed.")
        files.extend(src / name for name in PROJECT_FILES if (src / name).is_file())
    with NamedTemporaryFile(dir=OUTPUT, suffix=".tmp", delete=False) as staging:
        temp = Path(staging.name)
    try:
        with ZipFile(temp, "w", compression=ZIP_DEFLATED, compresslevel=4) as archive:
            for path in sorted(files):
                if not path.resolve().is_relative_to(src.resolve()) or not path.resolve().is_relative_to(ROOT):
                    raise ValueError(f"External path rejected: {path}")
                archive.write(path, (Path(src.name) / path.relative_to(src)).as_posix())
            if src == PROJECT:
                for license_file in (ROOT / "THREE-LICENSE.txt", BASE.parent / "mobilefont/OFL.txt"):
                    if license_file.is_file() and f"{src.name}/{license_file.name}" not in archive.namelist():
                        require(license_file)
                        archive.write(license_file, f"{src.name}/{license_file.name}")
        with ZipFile(temp) as archive:
            corrupt = archive.testzip()
            if corrupt:
                raise ValueError(f"Invalid ZIP entry: {corrupt}")
        temp.replace(dest)
    finally:
        temp.unlink(missing_ok=True)
    with dest.open("rb") as f:
        digest = hashlib.file_digest(f, "sha256").hexdigest()
    print(f"{dest}  SHA-256 {digest}", flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("target", nargs="?", choices=["all", "unity", "windows"], default="all")
    target = parser.parse_args().target
    if target in {"all", "unity"}:
        pack(PROJECT, ["Assets/Scenes/Shipai.unity", "Assets/Campus/CampusData.json",
                       "Assets/Campus/Textures/places.png", "Assets/Campus/Textures/patinaNR.png",
                       "Assets/Resources/Board503/Page0.bytes", "Assets/Resources/MathWeekly.bytes",
                       "Assets/Resources/SchoolDay.json", "Assets/Editor/CampusAndroid.cs",
                       "Assets/Resources/ShipaiSans.ttf", "Assets/Resources/CampusIrradiance.bytes",
                       "Assets/Resources/Students.bytes", "Assets/Editor/ImportCampus.cs",
                       "Packages/manifest.json", "ProjectSettings/ProjectSettings.asset",
                       "ProjectSettings/ProjectVersion.txt"])
    if target in {"all", "windows"}:
        pack(WINDOWS, ["Shipai.exe", "UnityPlayer.dll", "Shipai_Data/data.unity3d",
                       "Shipai_Data/Managed/Assembly-CSharp.dll"])
