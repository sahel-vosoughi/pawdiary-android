"""Recompute the local script hashes before packaging. The manifest contains no remote scripts."""
import base64, hashlib, re
from pathlib import Path
root=Path(__file__).parent/'assets'
page=root/'index.html'
html=page.read_text()
hashes=[]
def script(m):
    name=m.group(1)
    digest=base64.b64encode(hashlib.sha256((root/name).read_bytes()).digest()).decode('ascii')
    hashes.append("'sha256-"+digest+"'")
    return '<script src="'+name+'" integrity="sha256-'+digest+'"></script>'
html=re.sub(r'<script src="([a-z]+\.js)"(?: integrity="[^"]*")?></script>',script,html)
assert len(hashes)==5
html=re.sub(r"script-src [^;]*;",'script-src '+' '.join(hashes)+';',html)
if page.read_text()!=html:page.write_text(html)
