import json
from functools import lru_cache
from pathlib import Path


@lru_cache(maxsize=1)
def behavioral_diagnoses():
    """Return billable FY2026 ICD-10-CM F codes and psychosocial Z55-Z65 codes."""
    path = Path(__file__).resolve().parent / "resources" / "icd10cm_behavioral_2026.json"
    return json.loads(path.read_text(encoding="utf-8"))


def diagnosis_label(code, description):
    if not code:
        return ""
    return f"{code} — {description}" if description else code


def parse_diagnosis(value):
    value = (value or "").strip()
    if not value:
        return "", ""
    code, separator, description = value.partition(" — ")
    return code.strip().upper(), description.strip() if separator else ""
