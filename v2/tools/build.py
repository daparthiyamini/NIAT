"""Builds index.html from index.src.html: fills in the universities list and state filter."""
import json, html, pathlib
root = pathlib.Path(__file__).resolve().parent.parent
unis = json.loads((root / 'tools/unis.json').read_text())
states = ['Telangana', 'Andhra Pradesh', 'Karnataka', 'Tamil Nadu', 'Maharashtra', 'Haryana',
          'Delhi NCR', 'Rajasthan', 'Madhya Pradesh', 'Uttar Pradesh', 'Odisha']
count = {s: sum(1 for u in unis if u[0] == s) for s in states}
btn = [f'      <button type="button" aria-pressed="true" data-s="all">All <b>{len(unis)}</b></button>']
btn += [f'      <button type="button" aria-pressed="false" data-s="{s}">{s} <b>{count[s]}</b></button>' for s in states if count[s]]
items = []
for state, name, kind, place in sorted(unis, key=lambda u: (states.index(u[0]) if u[0] in states else 99, u[1])):
    city = place.split('·')[0].strip()
    kind_html = f'<i>{html.escape(kind)}</i>' if kind else ''
    items.append(f'      <li data-s="{html.escape(state)}"><b>{html.escape(name)}</b>{kind_html}'
                 f'<span>{html.escape(city)}, {html.escape(state)}</span><em>UGC recognised</em></li>')
src = (root / 'index.src.html').read_text()
out = src.replace('<!--STATES-->', '\n'.join(btn)).replace('<!--UNIS-->', '\n'.join(items))
(root / 'index.html').write_text(out)
print('built index.html with', len(items), 'universities')
