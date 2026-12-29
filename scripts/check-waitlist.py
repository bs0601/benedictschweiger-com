"""Keep the former editorial site out of the deployment, including stale files."""
from pathlib import Path
from xml.etree import ElementTree as ET

site = Path('public')
separate = {'auth-init','review','workflow','casa-maresias','casa-maresias-privado'}
allowed = {
    'index.html','datenschutz/index.html','impressum/index.html','sitemap.xml',
    '_redirects','css/kanal.css','js/messung.js','images/terrasse.webp',
    'images/arbeit.mp4','images/zuhoeren.webp','images/kueste.webp','review-queue.json'
}
actual = {p.relative_to(site).as_posix() for p in site.rglob('*')
          if p.is_file() and p.relative_to(site).parts[0] not in separate}
if actual != allowed:
    raise SystemExit(f'Unexpected output: {sorted(actual - allowed)}. Missing: {sorted(allowed - actual)}')
base = 'https://benedictschweiger.com/'
sitemap = {node.text for node in ET.parse(site/'sitemap.xml').findall('.//{*}loc')}
if sitemap != {base,base+'impressum/',base+'datenschutz/'}:
    raise SystemExit('Unexpected sitemap entries')
print('Waitlist only · output and sitemap verified')
