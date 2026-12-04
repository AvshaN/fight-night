"""A prop worn around the hips (a belt, a skirt), cut to the pattern the app fits to each fighter.

    blender --background --python worn_prop.py -- <model.glb> <out.glb>
        [--faces=6000] [--tex=1024] [--wrap=thin|shell] [--spread=1] [--axis=z|x|y|thin] [--flip]
        [--turn=0] [--shots=<prefix>] [--stand]

<model.glb> is the prop as a model with a hole through it where the body goes: what Meshy
returns for "a belt buckled into a closed loop" or "a tutu worn by nobody". What it does:
  1. stands the prop up, so that the line through the hole is the vertical (--axis: which
     way that line runs in the model, z = it already stands; thin = the way the prop is
     thinnest; --flip stands it on its head);
  2. finds the hole and measures it all the way round, where it is tightest;
  3. puts the middle of the hole at the origin and stretches the prop until the hole is one
     unit across and one unit deep. fighter3d.js stretches that back to the outline of
     whoever wears it, so one belt fits a slim fighter and a broad one;
  4. makes a thin copy of about --faces triangles, paints the full model's colour, shine and
     relief onto it (pictures of --tex pixels a side) and writes a GLB, front towards +Z as
     the fighters face (--turn=deg turns it about the vertical first when its front is
     elsewhere). --wrap picks how the copy is made: thin = the model's own mesh, thinned (a
     belt); shell = a clean skin laid over the model's top and underside, for wide props of
     thin cloth that a thinning would shred (a skirt). Left out, a prop much wider than its
     hole gets the shell. --spread=k keeps a share k of how far the prop stands out from
     its hole and of how low it hangs: Meshy's tutu at full size is 1.4 m across on a broad
     fighter.
--stand is for a prop that is not worn but stands on the floor (the all-time trophy): steps 2
and 3 are skipped; the prop is put with the middle of its foot at the origin and made one unit
tall, and the app sizes it from there.
tools/build-fighter.mjs then packs it: node build-fighter.mjs <out.glb> ../fighters/gear/belt.glb tmp --tex=512
"""
import math
import os
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

argv = sys.argv[sys.argv.index("--") + 1:]
src, dst = argv[0], argv[1]
opts = {}
for a in argv[2:]:
    k, _, v = a[2:].partition("=")
    opts[k] = v or "1"
faces = int(opts.get("faces", "6000"))

bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
bpy.ops.import_scene.gltf(filepath=src)
meshes = [o for o in bpy.data.objects if o.type == "MESH"]
for o in bpy.data.objects:
    o.select_set(o in meshes)
bpy.context.view_layer.objects.active = meshes[0]
if len(meshes) > 1:
    bpy.ops.object.join()
M = bpy.context.view_layer.objects.active
mw = M.matrix_world.copy()
M.parent = None
M.matrix_world = mw
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
for o in list(bpy.data.objects):
    if o is not M:
        bpy.data.objects.remove(o)
me = M.data


def points():
    a = np.empty(len(me.vertices) * 3)
    me.vertices.foreach_get("co", a)
    return a.reshape(-1, 3)


# ------------------------------------------------------------------ 1. stand it up
how = opts.get("axis", "z")
if how == "thin":
    P = points()
    axis = Vector(np.linalg.eigh(np.cov((P - P.mean(axis=0)).T))[1][:, 0])
    if axis.z < 0:
        axis = -axis
else:
    axis = Vector({"x": (1, 0, 0), "y": (0, 1, 0), "z": (0, 0, 1)}[how])
R = axis.rotation_difference(Vector((0, 0, 1))).to_matrix().to_4x4()
if "flip" in opts:
    R = Matrix.Rotation(math.pi, 4, "X") @ R
R = Matrix.Rotation(math.radians(float(opts.get("turn", "0"))), 4, "Z") @ R
me.transform(R)
me.update()

STAND = "stand" in opts
if STAND:
    # ---------------------------------------------------------------- 2-3. a prop that stands on the floor
    P = points()
    lo, hi = P.min(axis=0), P.max(axis=0)
    k = 1.0 / (hi[2] - lo[2])
    me.transform(Matrix.Diagonal((k, k, k, 1.0)) @ Matrix.Translation((-(lo[0] + hi[0]) / 2.0, -(lo[1] + hi[1]) / 2.0, -lo[2])))
    me.update()
    print("STANDS %.3f x %.3f x %.3f, made one unit tall" % (hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]))
else:
    # ------------------------------------------------------------------ 2. the hole
    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    bvh = BVHTree.FromBMesh(bm)
    P = points()
    lo, hi = P.min(axis=0), P.max(axis=0)
    tall = hi[2] - lo[2]
    # where a line straight down touches nothing; the hole is the free place farthest from any wall
    N = 48
    free = np.zeros((N, N), dtype=bool)
    xs = lo[0] + (np.arange(N) + 0.5) / N * (hi[0] - lo[0])
    ys = lo[1] + (np.arange(N) + 0.5) / N * (hi[1] - lo[1])
    for i in range(N):
        for j in range(N):
            free[i, j] = bvh.ray_cast(Vector((xs[i], ys[j], hi[2] + 1.0)), Vector((0, 0, -1)), tall + 2.0)[0] is None
    if not free.any():
        raise SystemExit("NO HOLE: nothing passes through this model from top to bottom")
    wall = np.argwhere(~free)
    best, c = -1.0, None
    for i, j in np.argwhere(free):
        d = min(i + 0.5, j + 0.5, N - i - 0.5, N - j - 0.5)   # the edge of the picture counts as a wall
        if len(wall):
            d = min(d, float(np.sqrt(((wall - (i, j)) ** 2).sum(axis=1)).min()))
        if d > best:
            best, c = d, Vector((xs[i], ys[j], 0.0))
    if best < 3.0:
        raise SystemExit("NO HOLE: the widest way through is only %.0f%% of the prop's width" % (best / N * 200))
    ANG, LEV = 72, 28
    for _ in range(3):
        rim, tight = [], []
        for k in range(ANG):
            d = Vector((math.cos(2 * math.pi * k / ANG), math.sin(2 * math.pi * k / ANG), 0.0))
            hits = []
            for l in range(LEV):
                z = lo[2] + (l + 0.5) / LEV * tall
                h = bvh.ray_cast(Vector((c.x, c.y, z)), d, 10.0)
                if h[0] is not None:
                    hits.append((h[3], z))
            if hits:
                r = min(h[0] for h in hits)
                rim.append(c + d * r)
                tight += [z for q, z in hits if q <= r * 1.06]
        x0, x1 = min(p.x for p in rim), max(p.x for p in rim)
        y0, y1 = min(p.y for p in rim), max(p.y for p in rim)
        c = Vector(((x0 + x1) / 2.0, (y0 + y1) / 2.0, 0.0))
    a, b, z0 = (x1 - x0) / 2.0, (y1 - y0) / 2.0, sum(tight) / len(tight)
    print("HOLE %.3f across, %.3f deep, tightest %.3f above the prop's foot; prop %.3f x %.3f x %.3f" % (
        2 * a, 2 * b, z0 - lo[2], hi[0] - lo[0], hi[1] - lo[1], tall))

    # ------------------------------------------------------------------ 3. the pattern
    me.transform(Matrix.Diagonal((1.0 / a, 1.0 / b, 2.0 / (a + b), 1.0)) @ Matrix.Translation((-c.x, -c.y, -z0)))
    me.update()

# ------------------------------------------------------------------ 4. thin it and write it
# Thinning a Meshy model in place tears its texture to shreds: its picture is cut into thousands
# of scraps and a thinned face ends up reaching across several. So the thin copy gets a fresh,
# tidy unwrap, and the full model's colour, shine and relief are painted onto that (a bake).
def tex_of(mat, socket):
    """The image node that feeds a socket of the material's shader, and the shader."""
    nt = mat.node_tree
    sh = next((n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"), None)
    if sh is None:
        return None, None
    node = sh.inputs[socket].links[0].from_node if sh.inputs[socket].links else None
    while node is not None and node.type != "TEX_IMAGE":
        nxt = next((i.links[0].from_node for i in node.inputs if i.links), None)
        node = nxt
    return node, sh


def bake(H, L, target, kind, lift, reach):
    """Paints one image of the thin copy L from the full model H. kind: base, mr or normal.
    The full model is looked for from `lift` outside the thin one's skin to `reach` inside it."""
    undo = []
    if kind != "normal":
        for mat in [m for m in H.data.materials if m and m.use_nodes]:
            nt = mat.node_tree
            out = next(n for n in nt.nodes if n.type == "OUTPUT_MATERIAL" and n.is_active_output)
            was = out.inputs["Surface"].links[0].from_socket if out.inputs["Surface"].links else None
            em = nt.nodes.new("ShaderNodeEmission")
            img, sh = tex_of(mat, "Base Color" if kind == "base" else "Roughness")
            if img is not None:
                nt.links.new(img.outputs["Color"], em.inputs["Color"])
            elif sh is not None and kind == "base":
                em.inputs["Color"].default_value = sh.inputs["Base Color"].default_value
            elif sh is not None:
                em.inputs["Color"].default_value = (1.0, sh.inputs["Roughness"].default_value, sh.inputs["Metallic"].default_value, 1.0)
            nt.links.new(em.outputs["Emission"], out.inputs["Surface"])
            undo.append((nt, out, was, em))
    nt = L.data.materials[0].node_tree
    for n in nt.nodes:
        n.select = n is target
    nt.nodes.active = target
    for o in bpy.data.objects:
        o.select_set(o is H or o is L)
    bpy.context.view_layer.objects.active = L
    bpy.ops.object.bake(type="NORMAL" if kind == "normal" else "EMIT", use_selected_to_active=True,
                        cage_extrusion=lift, max_ray_distance=lift + reach, margin=8, use_clear=True)
    for nt, out, was, em in undo:
        if was is not None:
            nt.links.new(was, out.inputs["Surface"])
        nt.nodes.remove(em)
    target.image.pack()


def shell(nth, nr):
    """A thin copy for a wide prop of thin cloth (a skirt), which a thinning would shred: a clean
    skin laid over it, the top as seen from straight above and the underside as seen from
    straight below, joined round the outer edge. Its picture is laid out as two bands, one for
    each half of the way round, each the skin unrolled from the inner underside to the inner top."""
    zs = 2.0 / (a + b)

    def drop(x, y, up):
        o = Vector((x * a + c.x, y * b + c.y, lo[2] - 1.0 if up else hi[2] + 1.0))
        h = bvh.ray_cast(o, Vector((0.0, 0.0, 1.0 if up else -1.0)), tall + 2.0)
        return None if h[0] is None else (h[0].z - z0) * zs

    def soft(v):
        return [(v[i - 1] + 2.0 * v[i] + v[(i + 1) % len(v)]) / 4.0 for i in range(len(v))]

    far = math.hypot(max(abs(lo[0] - c.x), abs(hi[0] - c.x)) / a, max(abs(lo[1] - c.y), abs(hi[1] - c.y)) / b)
    dirs = [(math.cos(2 * math.pi * i / nth), math.sin(2 * math.pi * i / nth)) for i in range(nth)]
    rin, rout, S = [], [], 400
    for ux, uy in dirs:                      # where the prop begins and ends along each spoke
        hit = [k for k in range(S + 1) if drop(ux * far * k / S, uy * far * k / S, False) is not None]
        rin.append(far * hit[0] / S if hit else None)
        rout.append(far * hit[-1] / S if hit else None)
    for v in (rin, rout):
        known = [x for x in v if x is not None]
        v[:] = soft([x if x is not None else sum(known) / len(known) for x in v])
    e = 0.004 * far
    R = [[rin[i] + e + (rout[i] - rin[i] - 2 * e) * (j / nr) ** 1.3 for j in range(nr + 1)] for i in range(nth)]
    grids = []
    for up in (False, True):
        G = [[drop(dirs[i][0] * R[i][j], dirs[i][1] * R[i][j], up) for j in range(nr + 1)] for i in range(nth)]
        for i in range(nth):                 # a spoke can slip between two ruffles: take the height next to it
            row = G[i]
            for j in range(1, nr + 1):
                if row[j] is None:
                    row[j] = row[j - 1]
            for j in range(nr - 1, -1, -1):
                if row[j] is None:
                    row[j] = row[j + 1]
        for i in range(nth):
            if G[i][0] is None:
                G[i] = list(G[i - 1])
        for j in range(nr + 1):
            col = soft([G[i][j] for i in range(nth)])
            for i in range(nth):
                G[i][j] = col[i]
        grids.append(G)
    T, B = grids
    bm2 = bmesh.new()
    vt = [[bm2.verts.new((dirs[i][0] * R[i][j], dirs[i][1] * R[i][j], max(T[i][j], B[i][j] + 0.01))) for j in range(nr + 1)] for i in range(nth)]
    vb = [[bm2.verts.new((dirs[i][0] * R[i][j], dirs[i][1] * R[i][j], B[i][j])) for j in range(nr + 1)] for i in range(nth)]

    def mean(f):
        return sum(f(i) for i in range(nth)) / nth

    lb = [mean(lambda i: (vb[i][j].co - vb[i][j + 1].co).length) for j in range(nr)]
    lt = [mean(lambda i: (vt[i][j].co - vt[i][j + 1].co).length) for j in range(nr)]
    lr = mean(lambda i: (vb[i][nr].co - vt[i][nr].co).length)
    total = sum(lb) + lr + sum(lt)
    wb = [sum(lb[:j]) / total for j in range(nr + 1)]
    wt = [(total - sum(lt[:j])) / total for j in range(nr + 1)]
    uvl = bm2.loops.layers.uv.new("UVMap")
    half = nth // 2

    def face(i, quad):
        f = bm2.faces.new([q[0] for q in quad])
        h = 0 if i < half else 1
        for l, q in zip(f.loops, quad):
            l[uvl].uv = (0.01 + 0.98 * (q[1] - h * half) / half, (h + 0.02 + 0.96 * q[2]) / 2.0)
        f.smooth = True

    for i in range(nth):
        k = (i + 1) % nth
        for j in range(nr):
            face(i, [(vt[i][j], i, wt[j]), (vt[i][j + 1], i, wt[j + 1]), (vt[k][j + 1], i + 1, wt[j + 1]), (vt[k][j], i + 1, wt[j])])
            face(i, [(vb[i][j], i, wb[j]), (vb[k][j], i + 1, wb[j]), (vb[k][j + 1], i + 1, wb[j + 1]), (vb[i][j + 1], i, wb[j + 1])])
        face(i, [(vt[i][nr], i, wt[nr]), (vb[i][nr], i, wb[nr]), (vb[k][nr], i + 1, wb[nr]), (vt[k][nr], i + 1, wt[nr])])
    bmesh.ops.triangulate(bm2, faces=bm2.faces)
    m2 = bpy.data.meshes.new("prop")
    bm2.to_mesh(m2)
    bm2.free()
    o = bpy.data.objects.new("prop", m2)
    sc.collection.objects.link(o)
    return o


tri = sum(len(p.vertices) - 2 for p in me.polygons)
P = points()
wide = float(np.hypot(P[:, 0], P[:, 1]).max())
wrap = "thin" if STAND else opts.get("wrap", "shell" if wide > 1.8 else "thin")
if wrap == "shell" or tri > faces:
    H = M
    if wrap == "shell":
        nr = 14
        M = shell(max(48, 2 * (faces // (2 * (4 * nr + 2)))), nr)
        me = M.data
        lift, reach = 0.3, 0.6
    else:
        M = H.copy()
        M.data = H.data.copy()
        M.name = "prop"
        sc.collection.objects.link(M)
        for o in bpy.data.objects:
            o.select_set(o is M)
        bpy.context.view_layer.objects.active = M
        # A model read from a GLB comes apart along every seam of its picture: thousands of loose
        # patches that a thinning would pull away from each other. Sew them together first.
        bm = bmesh.new()
        bm.from_mesh(M.data)
        nv = len(bm.verts)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4)
        print("SEWN %d points -> %d" % (nv, len(bm.verts)))
        bm.to_mesh(M.data)
        bm.free()
        mod = M.modifiers.new("thin", "DECIMATE")
        mod.ratio = faces / tri
        bpy.ops.object.modifier_apply(modifier="thin")
        me = M.data
        while me.uv_layers:
            me.uv_layers.remove(me.uv_layers[0])
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="SELECT")
        bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.006)
        bpy.ops.object.mode_set(mode="OBJECT")
        lift, reach = (0.02, 0.05) if STAND else (0.04, 0.08)
    size = int(opts.get("tex", "1024"))
    mat = bpy.data.materials.new("prop")
    mat.use_nodes = True
    nt = mat.node_tree
    sh = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    tex = {}
    for kind in ("base", "mr", "normal"):
        img = bpy.data.images.new("prop_" + kind, size, size, alpha=False)
        img.colorspace_settings.name = "sRGB" if kind == "base" else "Non-Color"
        n = nt.nodes.new("ShaderNodeTexImage")
        n.image = img
        tex[kind] = n
    nt.links.new(tex["base"].outputs["Color"], sh.inputs["Base Color"])
    sep = nt.nodes.new("ShaderNodeSeparateColor")
    nt.links.new(tex["mr"].outputs["Color"], sep.inputs["Color"])
    nt.links.new(sep.outputs["Green"], sh.inputs["Roughness"])
    nt.links.new(sep.outputs["Blue"], sh.inputs["Metallic"])
    nm = nt.nodes.new("ShaderNodeNormalMap")
    nt.links.new(tex["normal"].outputs["Color"], nm.inputs["Color"])
    me.materials.clear()
    me.materials.append(mat)
    for p in me.polygons:
        p.use_smooth = True
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = 4
    for kind in ("base", "mr", "normal"):
        bake(H, M, tex[kind], kind, lift, reach)
    nt.links.new(nm.outputs["Normal"], sh.inputs["Normal"])
    bpy.data.objects.remove(H)
else:
    for p in me.polygons:
        p.use_smooth = True
spread = float(opts.get("spread", "1"))
if spread != 1.0 and not STAND:                            # a skirt that stands out less far, and hangs less low
    P = points()
    r = np.hypot(P[:, 0], P[:, 1])
    f = np.where(r > 1.0, (1.0 + (r - 1.0) * spread) / np.maximum(r, 1e-9), 1.0)
    P[:, 0] *= f
    P[:, 1] *= f
    P[:, 2] *= spread
    me.vertices.foreach_set("co", P.ravel())
    me.update()
print("FACES %d -> %d (%s)" % (tri, sum(len(p.vertices) - 2 for p in me.polygons), wrap))

if "shots" in opts:
    sc.render.engine = "BLENDER_EEVEE_NEXT"
    w = bpy.data.worlds.new("w")
    sc.world = w
    w.use_nodes = True
    w.node_tree.nodes["Background"].inputs["Color"].default_value = (0.35, 0.35, 0.37, 1)
    w.node_tree.nodes["Background"].inputs["Strength"].default_value = 1.2
    for r in ((50, 0, 30), (60, 0, 200)):
        sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
        sun.data.energy = 2.5
        sun.rotation_euler = tuple(math.radians(x) for x in r)
        sc.collection.objects.link(sun)
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    sc.collection.objects.link(cam)
    sc.camera = cam
    sc.render.resolution_x = sc.render.resolution_y = 600
    P = points()
    size = float(np.abs(P).max())
    for tag, ang, elev in (("front", 0.0, 8.0), ("side", 90.0, 8.0), ("top", 0.0, 85.0), ("back", 180.0, 25.0)):
        a2, e = math.radians(ang), math.radians(elev)
        cam.location = Vector((math.sin(a2) * math.cos(e), -math.cos(a2) * math.cos(e), math.sin(e))) * size * 4.2
        cam.rotation_euler = (-cam.location).to_track_quat("-Z", "Y").to_euler()
        sc.render.filepath = "%s_%s.png" % (opts["shots"], tag)
        bpy.ops.render.render(write_still=True)
    for o in list(bpy.data.objects):
        if o is not M:
            bpy.data.objects.remove(o)

for o in bpy.data.objects:
    o.select_set(o is M)
bpy.context.view_layer.objects.active = M
bpy.ops.export_scene.gltf(filepath=dst, export_format="GLB", use_selection=True, export_animations=False,
                          export_tangents=False, export_yup=True)
print("WROTE", dst, os.path.getsize(dst) // 1024, "KB")
