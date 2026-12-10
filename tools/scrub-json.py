# Prints JSON from stdin (for example Meshy CLI output) with signed URLs and secrets hidden, so they never end up in a
# chat or a log. Optional arguments: dotted paths to print only those values.
#   meshy ... --format json | python tools/scrub-json.py result.id result.status
import json, sys

raw = sys.stdin.read()
try:
    d = json.loads(raw)
except Exception:
    i = raw.find('{')
    d = json.loads(raw[i:]) if i >= 0 else {'unparsed': raw[:400]}

def scrub(o, k=''):
    if isinstance(o, dict):
        return {a: scrub(b, a) for a, b in o.items()}
    if isinstance(o, list):
        return [scrub(x, k) for x in o]
    if isinstance(o, str):
        if any(t in k.lower() for t in ('token', 'secret', 'credential', 'device_code', 'password')):
            return '<hidden>'
        if o.startswith('http') and ('?' in o or 'assets.meshy' in o):
            return '<url>'
    return o

def get(o, path):
    for part in path.split('.'):
        if isinstance(o, list):
            o = o[int(part)]
        elif isinstance(o, dict):
            o = o.get(part)
        else:
            return None
    return o

d = scrub(d)
if len(sys.argv) > 1:
    for p in sys.argv[1:]:
        print(p, '=', json.dumps(get(d, p), ensure_ascii=False))
else:
    print(json.dumps(d, indent=1, ensure_ascii=False)[:6000])
