"""Offline conversion of the reviewed StatCan archive. Never updates the pins."""
import csv
import hashlib
import io
import json
from pathlib import Path
import sys
from tempfile import NamedTemporaryFile
from zipfile import ZipFile

WEB = Path(__file__).resolve().parents[1] / "web"
CONFIG = json.loads((WEB / "config.json").read_text(encoding="utf-8"))
EDITION = CONFIG["edition"]


def extract(path):
    with ZipFile(path) as archive:
        raw = {}
        for name, signature in EDITION["hashes"].items():
            blob = archive.read(name)
            if hashlib.sha256(blob).hexdigest() != signature:
                raise ValueError(f"{name} changed. Review the source before changing the pins.")
            raw[name] = io.StringIO(blob.decode("utf-8-sig"))
    table = EDITION["table"]
    metadata = csv.reader(raw[table + "_MetaData.csv"])
    next(metadata)
    if next(metadata)[:2] != [EDITION["title"], table]:
        raise ValueError("Unexpected table")
    dimensions = {str(i): {} for i in range(1, 6)}
    parent = {}
    for row in metadata:
        if len(row) < 7 or row[0] not in dimensions or not row[3].isdigit():
            continue
        dimensions[row[0]][row[3]] = row[1]
        if row[0] == "2" and row[4]:
            parent[row[3]] = row[4]
    if set(dimensions["2"]) - parent.keys() != {k for k, *_ in CONFIG["categories"]}:
        raise ValueError("Review activity groups")
    groups = {}
    for number, row in enumerate(csv.DictReader(raw[table + ".csv"]), 2):
        g, k, a, s, m = row["COORDINATE"].split(".")
        labels = [dimensions[d][key] for d, key in zip(dimensions, [g,k,a,s,m])]
        if labels != [row[key] for key in ("GEO","Activity group","Age group","Gender","Statistics")]:
            raise ValueError(f"Member mismatch at {number}")
        metric = int(m)
        if 7 <= metric <= 12:
            continue  # Proportions of a day, unused here.
        unit = "Hours" if metric <= 6 else "Percent"
        status, value = row["STATUS"], row["VALUE"]
        if (row["REF_DATE"] != EDITION["year"] or row["UOM"] != unit or row["SCALAR_FACTOR"] != "units"
                or status not in ("","E","F","0s") or (value == "") != (status in ("F","0s"))):
            raise ValueError(f"Unexpected unit, year or status at {number}")
        value = float(value) if value else None
        if value is not None and not 0 <= value <= (24 if unit == "Hours" else 100):
            raise ValueError(f"Out of range at {number}")
        entry = groups.setdefault(f"{g}.{a}.{s}", {}).setdefault(k, [])
        if metric in (1,4,13):
            entry.append([number, row["VECTOR"], value, status])
        elif number == entry[-1][0] + (metric - 1) % 3:
            entry[-1].extend([value, status])
        else:
            raise ValueError(f"Confidence interval out of sequence at {number}")
    if len(groups) != len(dimensions["1"]) * len(dimensions["3"]) * len(dimensions["4"]):
        raise ValueError("Missing survey groups")
    for rows in groups.values():
        if rows.keys() != dimensions["2"].keys() or any(
                len(record) != 3 or any(len(series) != 8 for series in record)
                for record in rows.values()):
            raise ValueError("Missing series")
    return dict(year=EDITION["year"], captured=EDITION["captured"], regions=dimensions["1"],
                activities=dimensions["2"], ages=dimensions["3"], genders=dimensions["4"],
                parent=parent, groups=groups)


def main(path):
    result = extract(path)
    destination = WEB / "data" / (EDITION["year"] + ".json")
    with NamedTemporaryFile(mode="w", encoding="utf-8", dir=destination.parent, delete=False) as temp:
        json.dump(result, temp, separators=(",", ":"), ensure_ascii=False)
        temp.write("\n")
    Path(temp.name).chmod(0o644)
    Path(temp.name).replace(destination)
    print(destination, len(result["groups"]), "groups")


if __name__ == "__main__":
    main(sys.argv[1])
