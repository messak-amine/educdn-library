import json
from pathlib import Path
from tempfile import TemporaryDirectory


PUBLIC_DIR = Path(__file__).resolve().parent / "public"
SUPPORTS_DIR = PUBLIC_DIR / "supports"
CATALOG_FILE = PUBLIC_DIR / "data" / "catalog.json"


def generate_catalog():
    documents = []
    for pdf in sorted(SUPPORTS_DIR.glob("*/*/*")):
        if pdf.suffix.lower() != ".pdf" or not pdf.is_file():
            continue

        module, category, _ = pdf.relative_to(SUPPORTS_DIR).parts
        documents.append({
            "module": module,
            "category": category,
            "title": pdf.stem,
            "path": pdf.relative_to(PUBLIC_DIR).as_posix(),
        })

    CATALOG_FILE.parent.mkdir(exist_ok=True)
    with TemporaryDirectory(dir=CATALOG_FILE.parent) as directory:
        temporary_file = Path(directory) / CATALOG_FILE.name
        temporary_file.write_text(
            json.dumps(documents, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
        )
        temporary_file.replace(CATALOG_FILE)

    print(f"Catalogue généré avec {len(documents)} document(s).")


if __name__ == "__main__":
    generate_catalog()
