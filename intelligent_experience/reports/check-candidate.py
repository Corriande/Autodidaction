"""Verify assembled files locally. Run from Desktop root, after npm run build."""
from hashlib import sha256
from pathlib import Path
import re

def digest(files):
    h = sha256()
    for f in files:
        h.update(f.as_posix().encode())
        h.update(f.read_bytes())
    return h.hexdigest()

def tree(folder):
    return sorted(f for f in Path(folder).rglob('*') if f.is_file())

scopes = ['src','server','e2e','tests','e2e-production','interactive_repo_graph']
files = [f for root in scopes for f in tree(root)]
print('Ledger', digest(files))
files += [Path(name) for name in ('vite.config.ts', 'playwright.config.ts','playwright.production.config.ts','package-lock.json','package.json','desktop.html','index.html')]
print('Candidate',digest(files))
assets = tree('dist')
assert Path('dist/index.html') in assets
assert Path('dist/interactive_repo_graph/paths.json').read_bytes()==Path('interactive_repo_graph/paths.json').read_bytes()
for f in assets:
    assert f.suffix not in ('.map','.pdf','.zip','.jsonl','.library','.autodidaction','.subject')
    assert not re.search(rb'(/Users/|/private/(tmp|var)/|/home/|PROTECTED_X51|STYLE_PRIVATE_MARKER|autodidaction:test-clock|__AUTODIDACTION|OPENAI_API_KEY|sk-proj-[a-zA-Z0-9_-]{24,}|Bearer [a-zA-Z0-9_-]{24,})',f.read_bytes()), f.name
print('Distribution',len(assets),digest(assets))

