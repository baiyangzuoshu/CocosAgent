"""Offline maintenance for a single Looters realm. No HTTP admin endpoints."""
import argparse
from contextlib import closing
from datetime import datetime, timezone
import json
import os
from pathlib import Path
import sqlite3

base = Path(__file__).resolve().parent
parser = argparse.ArgumentParser(description="Inspect a realm or take a consistent SQLite backup.")
parser.add_argument("action", choices=("status", "backup", "player"))
parser.add_argument("--db", type=Path, default=Path(os.getenv("LOOTERS_DB", "data/world.sqlite")))
parser.add_argument("--id", type=int, help="Public village number")
args = parser.parse_args()
path = (base / args.db).resolve()
if not path.is_file():
    parser.error("No database found. Start the server first or pass --db.")
with closing(sqlite3.connect(path.as_uri()+"?mode=ro", uri=True)) as db:
    db.execute("PRAGMA query_only=ON")
    if args.action == "backup":
        folder = path.parent / "backups"
        folder.mkdir(mode=0o700,parents=True, exist_ok=True)
        output = folder / datetime.now(timezone.utc).strftime("world-%Y%m%d-%H%M%S-%f.sqlite")
        output.touch(mode=0o600,exist_ok=False)
        with closing(sqlite3.connect(output)) as target:
            db.backup(target)
            if target.execute("PRAGMA integrity_check").fetchone()!=("ok",):
                raise SystemExit("Backup integrity check failed.")
        print(output)
    elif args.action == "player":
        if not args.id:
            parser.error("Specify --id")
        row = db.execute("SELECT version,village FROM players WHERE id=?", (args.id,)).fetchone()
        if not row:
            parser.error("Village not found.")
        p = json.loads(row[1])
        print(json.dumps(dict(id=args.id, revision=row[0], buildings=len(p["buildings"]),
                              reports=len(p["reports"]), defenses=len(p["defense"]),
                              stage=p.get("active",{}).get("level"),
                              **{k:p[k] for k in ("level","gold","food","gems","cups")}),indent=2))
    else:
        check = db.execute("PRAGMA quick_check").fetchone()[0]
        counts = {table: db.execute("SELECT count(*) FROM "+table).fetchone()[0]
                  for table in ("players", "clans", "members", "friends", "messages")}
        print(json.dumps(dict(integrity=check, **counts), indent=2))
