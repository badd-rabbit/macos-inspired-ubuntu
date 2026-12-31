#!/usr/bin/env python3
"""Fail on broken local links, or documents not linked to and from AGENTS.md."""
import re
import sys
from pathlib import Path

root = Path(sys.argv[1] if len(sys.argv) > 1 else Path(__file__).parent.parent).resolve()
top = root / "AGENTS.md"
docs = [p for p in root.rglob("*.md") if p.relative_to(root).parts[0] not in ("vendor", "backup", "CLAUDE.md")]


def slug(heading):
    return re.sub(r"[^\w\- ]", "", heading.strip().lower()).replace(" ", "-")


errors, links = [], {}
for doc in docs:
    links[doc] = set()
    for target in re.findall(r"\]\(([^)]+)\)", doc.read_text()):
        if re.match(r"\w+:", target):
            continue
        path, _, anchor = target.partition("#")
        dest = (doc.parent / path).resolve() if path else doc
        links[doc].add(dest)
        if not dest.exists():
            errors.append(f"{doc.relative_to(root)}: broken link {target}")
        elif anchor and anchor not in map(slug, re.findall(r"^#+ (.+)$", dest.read_text(), re.M)):
            errors.append(f"{doc.relative_to(root)}: missing heading {target}")

for doc in docs:
    if doc == top:
        continue
    if doc not in links.get(top, ()):
        errors.append(f"AGENTS.md does not link {doc.relative_to(root)}")
    if top not in links[doc]:
        errors.append(f"{doc.relative_to(root)} does not link back to AGENTS.md")

print("\n".join(errors) or f"OK: {len(docs)} documents linked")
sys.exit(bool(errors))
