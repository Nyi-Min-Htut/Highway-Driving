"""Run from the project root after npm run build. No build tools are needed on the host."""
import json
import zipfile
from pathlib import Path

out = Path('test-results')
out.mkdir(exist_ok=True)
name = out / 'Bayline-Mobile-Online.zip'
with zipfile.ZipFile(name, 'w', compression=zipfile.ZIP_DEFLATED, compresslevel=3) as bundle:
    for item in ['index.html','serve.mjs','rooms.mjs','src/fleet.js','Start Multiplayer.command','Start Internet Play.command',
                 'assets/CREDITS.txt','mobile/bayline-192.png','mobile/bayline-512.png',
                 'mobile/app.webmanifest','mobile/sw.js']:
        bundle.write(item)
    bundle.writestr('package.json',json.dumps({
        'name':'bayline-server','private':True,'type':'module','version':'1.0.0',
        'engines':{'node':'>=20'},
        'scripts':{'start':'node serve.mjs --multiplayer','multiplayer':'node serve.mjs --multiplayer'}
    },indent=2))
    doc = Path('README.md').read_text()
    bundle.writestr('README.md', '# Bayline mobile and online\n\n'+ doc[doc.index('## Install on a phone'):doc.index('## Development')]+doc[doc.index('## Credits'):])
with zipfile.ZipFile(name) as bundle:
    assert bundle.testzip() is None
    for item in bundle.namelist():
        if item not in ('README.md','package.json'):
            assert bundle.read(item) == Path(item).read_bytes()
print(name, name.stat().st_size)
