"""
Merge a downloaded per-profile JSON file (from scrape_snippet_v2.js) into
the master data/freelancers.json, keyed by freelancer_name. Re-running this
for the same freelancer replaces their old entry rather than duplicating it.

Usage:
    python merge_data.py "C:\\path\\to\\downloaded-profile-data.json"
"""
import json
import sys
from pathlib import Path

DATA_FILE = Path(__file__).parent / "data" / "freelancers.json"


def main() -> None:
    if len(sys.argv) != 2:
        print("Usage: python merge_data.py <path-to-downloaded-profile.json>")
        sys.exit(1)

    new_record = json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))

    DATA_FILE.parent.mkdir(exist_ok=True)
    records = json.loads(DATA_FILE.read_text(encoding="utf-8")) if DATA_FILE.exists() else []

    for i, r in enumerate(records):
        if new_record["freelancer_name"] and r["freelancer_name"] == new_record["freelancer_name"]:
            records[i] = new_record
            break
    else:
        records.append(new_record)

    DATA_FILE.write_text(json.dumps(records, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"Merged '{new_record['freelancer_name']}' ({len(new_record['projects'])} projects) into {DATA_FILE}")
    print(f"Master file now has {len(records)} freelancer(s) total.")


if __name__ == "__main__":
    main()
