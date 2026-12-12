# Gives fighters the skin tone of another fighter, in the colour texture inside the model file.
#
#   python -I tools/skin-tone.py fighters/avsha.glb fighters/hq/avsha.glb ... --like fighters/hq/tal.glb
#   ... --dry      measure and print only, write nothing
#
# The owner asked for Avsha, Kiko and Idan to have Tal's darker tone ("none of us has light skin"). Run it on a
# fighter's phone model and arena model after building them (tools/arena-fighters.ps1 does it for the arena models).
# Running it again changes nothing: it measures the skin as it is and moves it to the tone asked for, and a model
# that is already there is left alone.
#
# What is skin is found the way the arena screen finds it for its bruises (skinOf and dress in arena.js; keep the two
# alike): the face is measured from the tip of the nose, the colour of the skin is read from the cheeks and the nose,
# every point of the mesh is skin or not by its colour, and that is smoothed over the surface so that a light strand
# of hair or a tan sleeve is not skin. Here that is then drawn into the texture, grown as far as the colour of skin
# goes (so no light rim is left along the hair or a collar), and only what is near the colour of skin is changed:
# eyes, brows, hair and cloth keep their colour.
import io, json, struct, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

COMP = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
SIZE = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
LUM = np.array([.2126, .7152, .0722])


def read_glb(path):
    b = open(path, 'rb').read()
    magic, _, _ = struct.unpack('<4sII', b[:12])
    assert magic == b'glTF', path + ' is not a GLB file'
    n, kind = struct.unpack('<I4s', b[12:20]); assert kind == b'JSON'
    j = json.loads(b[20:20 + n])
    m, kind = struct.unpack('<I4s', b[20 + n:28 + n]); assert kind == b'BIN\0'
    return j, b[28 + n:28 + n + m]


def write_glb(path, j, views):
    """views: the bytes of every buffer view, in order. They are laid out again one after another."""
    out = bytearray()
    for v, data in zip(j['bufferViews'], views):
        while len(out) % 4: out.append(0)
        v['byteOffset'] = len(out); v['byteLength'] = len(data); v['buffer'] = 0
        out += data
    while len(out) % 4: out.append(0)
    j['buffers'] = [{'byteLength': len(out)}]
    js = json.dumps(j, separators=(',', ':')).encode('utf-8')
    js += b' ' * (-len(js) % 4)
    total = 12 + 8 + len(js) + 8 + len(out)
    with open(path, 'wb') as f:
        f.write(struct.pack('<4sII', b'glTF', 2, total) + struct.pack('<I4s', len(js), b'JSON') + js + struct.pack('<I4s', len(out), b'BIN\0') + bytes(out))


def view_bytes(j, bin_, i):
    v = j['bufferViews'][i]
    assert v.get('buffer', 0) == 0 and 'extensions' not in v, 'a packed or outside buffer is not handled'
    o = v.get('byteOffset', 0)
    return bin_[o:o + v['byteLength']]


def accessor(j, bin_, i):
    """The numbers of an accessor, as floats where the file says they stand for a share of one."""
    a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]
    dt = np.dtype(COMP[a['componentType']]); n = SIZE[a['type']]; size = dt.itemsize * n
    off = v.get('byteOffset', 0) + a.get('byteOffset', 0); stride = v.get('byteStride') or size; cnt = a['count']
    raw = np.frombuffer(bin_, dtype=np.uint8, count=stride * (cnt - 1) + size, offset=off)
    pick = np.arange(cnt)[:, None] * stride + np.arange(size)[None, :]
    arr = raw[pick].copy().view(dt).reshape(cnt, n)
    if a.get('normalized'):
        top = {np.int8: 127, np.uint8: 255, np.int16: 32767, np.uint16: 65535}[COMP[a['componentType']]]
        arr = np.maximum(arr.astype(np.float64) / top, -1.0)
    return arr


def unit(v):
    return v / np.linalg.norm(v)


def step(a, b, x):
    """smoothstep, also for a > b (then it falls)."""
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


class Fighter:
    def __init__(self, path):
        self.path = path
        j, bin_ = self.j, self.bin = read_glb(path)
        mat = j['materials'][0]; tex = j['textures'][mat['pbrMetallicRoughness']['baseColorTexture']['index']]
        src = tex.get('extensions', {}).get('EXT_texture_webp', {}).get('source', tex.get('source'))
        self.image = j['images'][src]
        self.img = Image.open(io.BytesIO(view_bytes(j, bin_, self.image['bufferView']))).convert('RGB')
        node = next(n for n in j['nodes'] if 'mesh' in n and 'skin' in n)
        prim = j['meshes'][node['mesh']]['primitives'][0]
        self.P = accessor(j, bin_, prim['attributes']['POSITION']).astype(np.float64)
        self.T = accessor(j, bin_, prim['attributes']['TEXCOORD_0']).astype(np.float64)
        self.tri = accessor(j, bin_, prim['indices']).astype(np.int64).reshape(-1, 3) if 'indices' in prim else np.arange(len(self.P)).reshape(-1, 3)
        skin = j['skins'][node['skin']]
        ibm = accessor(j, bin_, skin['inverseBindMatrices']).astype(np.float64)
        self.R = {}
        for k, jn in enumerate(skin['joints']):
            name = j['nodes'][jn].get('name', '').lower()
            if name not in self.R: self.R[name] = np.linalg.inv(ibm[k].reshape(4, 4).T)[:3, 3]
        self.measure()

    def colours(self, uv, small):
        """Linear red, green, blue and brightness at places in the texture (as the app reads them: from a 512 copy)."""
        n = small.shape[0]
        x = np.minimum(n - 1, np.floor((uv[:, 0] % 1.0) * n)).astype(int); y = np.minimum(n - 1, np.floor((uv[:, 1] % 1.0) * n)).astype(int)
        c = small[y, x]
        return np.concatenate([c, (c @ LUM)[:, None]], axis=1)

    def measure(self):
        R, P, T, tri = self.R, self.P, self.T, self.tri
        up = R['head_end'] - R['head']; ln = np.linalg.norm(up); up = up / ln
        f = R['headfront'] - R['head']; f = unit(f - up * (f @ up)); l = np.cross(up, f)
        bu = unit(R['spine'] - R['hips']) if 'hips' in R and 'spine' in R else up
        mt = float(np.abs(bu) @ (P.max(0) - P.min(0))) / 1.7
        # the face, measured from the tip of the nose
        v = P - R['head']; h = v @ up; z = v @ f
        near = (h > .03 * mt) & (h < .095 * mt) & (np.abs(v @ l) < .015 * mt)
        if near.any():
            i = np.flatnonzero(near)[np.argmax(z[near])]; r = .115 * mt
            c = R['head'] + up * (h[i] + .012 * mt) + f * (z[i] - r)
        else:
            r = ln * .54; c = R['head'] + up * ln * .5
        small = (np.asarray(self.img.resize((512, 512), Image.BILINEAR), dtype=np.float64) / 255) ** 2.2
        # the colour of the skin: the cheeks and the nose, four places in every triangle there
        cen = (P[tri].mean(1) - c) / r
        x, y, zz = cen @ l, cen @ up, cen @ f; q = np.sqrt(x * x + y * y + zz * zz)
        on = (q >= .7) & (q <= 1.15) & (zz / q >= .72) & (np.abs(x / q) <= .5) & (y / q >= -.3) & (y / q <= .08)
        W = np.array([[1 / 3, 1 / 3, 1 / 3], [2 / 3, 1 / 6, 1 / 6], [1 / 6, 2 / 3, 1 / 6], [1 / 6, 1 / 6, 2 / 3]])
        got = self.colours(np.einsum('wk,tkc->twc', W, T[tri[on]]).reshape(-1, 2), small)
        assert len(got) >= 12, self.path + ': no face was found to read the skin from'
        got = got[np.argsort(got[:, 3], kind='stable')]
        lit = got[got[:, 3] > got[int(len(got) * .9), 3] * .3]
        part = lit[int(len(lit) * .3):int(np.ceil(len(lit) * .85))].mean(0)
        self.br = part[3]; self.ref = part[:3] / part[3]
        # every point of the mesh by its own colour, then smoothed over the surface
        col = self.colours(T, small)
        lr = col[:, 3] / self.br; cd = np.linalg.norm(col[:, :3] / np.maximum(col[:, 3], .003)[:, None] - self.ref, axis=1)
        is_ = ((lr > .35) & (lr < 3) & (cd < .22)).astype(np.float64)
        _, one = np.unique(np.round(P * 4096).astype(np.int64), axis=0, return_inverse=True); one = one.reshape(-1)
        cur = np.bincount(one, is_) / np.bincount(one)
        a, b, d = one[tri[:, 0]], one[tri[:, 1]], one[tri[:, 2]]
        for _ in range(4):
            acc = cur.copy(); cnt = np.ones_like(cur)
            for p, q1, q2 in ((a, b, d), (b, a, d), (d, a, b)):
                np.add.at(acc, p, cur[q1] + cur[q2]); np.add.at(cnt, p, 2)
            cur = acc / cnt
        self.bare = cur[one]

    def skin_srgb(self):
        return tuple(int(round(255 * float(x) ** (1 / 2.2))) for x in self.ref * self.br)

    def retone(self, want):
        """Moves the skin to the colour `want` (linear red, green, blue). Gives the new texture and the share of it changed."""
        w, h = self.img.size
        lin = (np.asarray(self.img, dtype=np.float64) / 255) ** 2.2
        lum = lin @ LUM; lr = lum / self.br
        cd = np.linalg.norm(lin / np.maximum(lum, .003)[..., None] - self.ref, axis=2)
        # where the mesh is bare skin, drawn into the texture
        reg = Image.new('L', (w, h), 0); draw = ImageDraw.Draw(reg)
        val = self.bare[self.tri].mean(1)
        for t, k in zip(self.T[self.tri], val):
            if k <= .5: continue
            pts = [(float(u % 1.0) * w, float(v % 1.0) * h) for u, v in t]
            draw.polygon(pts, fill=255, outline=255)
        region = np.asarray(reg) > 0
        # grown as far as the colour of skin goes, a couple of centimetres at most
        skinlike = (lr > .12) & (lr < 3.4) & (cd < .45)
        region &= skinlike | (lr <= .12)
        for _ in range(int(round(14 * w / 1024))):
            g = region.copy()
            g[1:] |= region[:-1]; g[:-1] |= region[1:]; g[:, 1:] |= region[:, :-1]; g[:, :-1] |= region[:, 1:]
            region = region | (g & skinlike)
        m = region * step(.55, .38, cd) * step(.05, .14, lr) * step(3.6, 2.8, lr)
        m = np.asarray(Image.fromarray((m * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(.8)), dtype=np.float64) / 255
        mul = want / (self.ref * self.br)
        out = lin * (1 + m[..., None] * (mul - 1))
        return Image.fromarray(np.clip(np.round(255 * out ** (1 / 2.2)), 0, 255).astype(np.uint8)), float((m > .5).mean()), mul

    def save(self, img):
        buf = io.BytesIO(); img.save(buf, 'WEBP', quality=88, method=6)
        views = [view_bytes(self.j, self.bin, i) for i in range(len(self.j['bufferViews']))]
        views[self.image['bufferView']] = buf.getvalue()
        write_glb(self.path, self.j, views)


def main():
    args = sys.argv[1:]; dry = '--dry' in args
    like = next((a.split('=', 1)[1] for a in args if a.startswith('--like=')), None)
    if '--like' in args: like = args[args.index('--like') + 1]
    files = [a for i, a in enumerate(args) if not a.startswith('--') and (i == 0 or args[i - 1] != '--like')]
    if not like or not files:
        sys.exit('usage: skin-tone.py <fighter.glb> ... --like <fighter.glb> [--dry]')
    tone = Fighter(like); want = tone.ref * tone.br
    print('%s: skin rgb%s' % (like, tone.skin_srgb()))
    for p in files:
        fi = Fighter(p)
        img, share, mul = fi.retone(want)
        near = abs(float(mul @ LUM) - 1) < .04 and float(np.abs(mul / (mul @ LUM) - 1).max()) < .04
        print('%s: skin rgb%s, times %s, %d%% of the texture is skin%s' % (p, fi.skin_srgb(), np.round(mul, 2).tolist(), round(share * 100), ' - already there, left alone' if near else ''))
        if near or dry: continue
        fi.save(img)
        print('  written, now rgb%s' % (Fighter(p).skin_srgb(),))


if __name__ == '__main__':
    main()
