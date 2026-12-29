"""Summarize minutes from a two-column CSV timesheet."""
import csv
import sys

def totals(rows):
    groups = {}
    for number, row in enumerate(rows, 2):
        if set(row) != {"project", "minutes"}:
            raise ValueError(f"Check row {number}: expected exactly project and minutes")
        project = (row.get("project") or "").strip()
        raw_minutes = row.get("minutes") or ""
        if not project or not raw_minutes.isascii() or not raw_minutes.isdecimal():
            raise ValueError(f"Check row {number}: project and whole nonnegative minutes required")
        minutes = int(raw_minutes)
        groups[project] = groups.get(project, 0) + minutes
    return groups

def report(groups):
    return "\n".join(f"{key}: {value // 60}h {value % 60:02}m" for key, value in sorted(groups.items()))

if __name__ == "__main__":
    try:
        if len(sys.argv) != 2:
            raise ValueError("Usage: python3 hours.py sample.csv")
        with open(sys.argv[1], encoding="utf-8-sig", newline="") as source:
            rows = csv.DictReader(source)
            if rows.fieldnames != ["project", "minutes"]:
                raise ValueError("Expected project,minutes header")
            print(report(totals(rows)))
    except (OSError, ValueError, csv.Error) as error:
        sys.exit(str(error))
