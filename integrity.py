"""Recompute the local script hashes before packaging. The manifest contains no remote scripts."""
import argparse
import base64, hashlib, re
from pathlib import Path
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--check',action='store_true',help='check without writing')
args=parser.parse_args()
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
assert len(hashes)==6
html=re.sub(r"script-src [^;]*;",'script-src '+' '.join(hashes)+';',html)
if page.read_text()!=html:
    if args.check:
        raise SystemExit('Packaged script hashes are out of date. Run python3 integrity.py.')
    page.write_text(html)
