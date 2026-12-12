"""A Meshy fighter given Mixamo moves.

    blender --background --python mixamo_fighter.py -- <rigged.glb> <out.glb> idle=<clip.fbx> win=<clip.fbx> lose=<clip.fbx>
        [--hands=auto|0.8] [--cut-win=0.5-4] [--travel-lose=0.35] [--side-lose=0] [--land-lose] [--centre-idle]
        [--mirror-idle] [--arms-out=8] [--keep-inside] [--retouch=x,y,z,r] [--shots=<prefix>]

<rigged.glb> is what Meshy's rigging returns: the body in an A-pose on Meshy's 24 bones,
which has no fingers. The clips are Mixamo downloads "without skin" (65 bones, T-pose).

What it does, in order:
  0. removes scraps of mesh shut inside the body, which a moving joint would push out;
  1. shrinks oversized hands about the wrist (--hands: a factor, or auto = down to 12% of
     the body's height, a gloved hand);
  2. adds Mixamo's fifteen finger bones to each hand, laid along the body's own fingers,
     and shares the hand's weight out between them, so a fist can close;
  3. copies each clip onto the body: every bone turns as far from the T-pose as Mixamo's
     does, measured in the room and not in the bone, so the two skeletons need not agree
     on how their bones are turned, only on what a T-pose is. The body's limbs are lined
     up with Mixamo's T-pose first (on paper: the mesh itself is not touched);
  4. writes one GLB with the clips inside, named as given (idle, win, lose, strike).

A clip named strike is the winner's punch or kick. The tool prints when and where it lands
(HIT ...): put those numbers in fighters/fighters.js as hit, reach and side, so the app starts
the loser's knockdown at that moment and aims the strike at the loser.
Clips named spar1, spar2, ... are the punches and kicks two fighters trade on the arena screen
while a match is on. They are measured the same way: their numbers go in fighters.js under spar,
with up as well (how high it lands: the one struck takes it on the head or on the body).
Clips named hurt.., block.. and dodge.. are what a fighter answers such a strike with there.

--cut-NAME=a-b keeps seconds a to b of a clip. --travel-NAME=k keeps a share k of the
clip's travel across the floor (a knockdown carries the fighter out of their corner).
--side-NAME=k does the same for travel to the fighter's own left and right alone, which
in the app is towards the camera and off the bottom of the stage. --land-NAME ends a
knockdown with the body lying straight back across the spot the fighter stood on, so that
it fits in their corner whichever corner that is. --centre-NAME puts the middle of a swaying stance on the
fighter's spot. --mirror-NAME plays a clip left-handed: a second fighter can use
the same stance and not look the same. --arms-out=deg swings the upper arms out from a
broad chest. --retouch=x,y,z,r paints dark faces within r metres of a point skin colour. --shots renders the body
in its T-pose and through each clip, to judge it by (--shots-only: and writes no GLB).
"""
import math
import os
import sys

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Quaternion, Vector
from mathutils.bvhtree import BVHTree

argv = sys.argv[sys.argv.index("--") + 1:]
src, dst = argv[0], argv[1]
opts = {}
clips = []
for a in argv[2:]:
    if a.startswith("--"):
        k, _, v = a[2:].partition("=")
        opts[k] = v or "1"
    else:
        name, _, path = a.partition("=")
        clips.append((name, path))
OUT_FPS = int(opts.get("fps", "30"))
SIDES = ("Left", "Right")
FINGERS = ("Thumb", "Index", "Middle", "Ring", "Pinky")
# Meshy's bone -> Mixamo's (Meshy numbers its spine from the top)
BODY = {"Hips": "Hips", "Spine02": "Spine", "Spine01": "Spine1", "Spine": "Spine2", "neck": "Neck", "Head": "Head"}
for s in SIDES:
    for n in ("Shoulder", "Arm", "ForeArm", "Hand", "UpLeg", "Leg", "Foot", "ToeBase"):
        BODY[s + n] = s + n


def only(o):
    for x in bpy.data.objects:
        if x.name in bpy.context.view_layer.objects:
            x.select_set(False)
    o.select_set(True)
    bpy.context.view_layer.objects.active = o


def rot(m):
    return m.decompose()[1]


# ------------------------------------------------------------------ the body
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
bpy.ops.import_scene.gltf(filepath=src)
A = next(o for o in bpy.data.objects if o.type == "ARMATURE")
M = max((o for o in bpy.data.objects if o.type == "MESH"), key=lambda o: len(o.data.vertices))
A.animation_data_clear()
for act in list(bpy.data.actions):
    bpy.data.actions.remove(act)
for o in list(bpy.data.objects):
    if o not in (A, M):
        bpy.data.objects.remove(o)
bpy.context.view_layer.update()
# metres, no object transforms left to carry
mw = M.matrix_world.copy()
M.parent = None
M.matrix_world = mw
for o in (A, M):
    only(o)
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
M.parent = A
M.matrix_parent_inverse = Matrix()
for pb in A.pose.bones:
    pb.rotation_mode = "QUATERNION"

# ------------------------------------------------------------------ retouching
# --retouch=x,y,z,r paints the dark faces within r metres of a point the colour of the
# skin around them. The texture can be black where the mesh folds in on itself (between
# neck and shoulder); a lifted shoulder opens the fold and shows it as a black sliver.
if "retouch" in opts:
    me = M.data
    img = next(n.image for n in me.materials[0].node_tree.nodes if n.type == "TEX_IMAGE" and n.image
               and any(l.to_socket.name == "Base Color" for l in n.outputs[0].links))
    TW, TH = img.size
    px = np.empty(TW * TH * 4, dtype=np.float32)
    img.pixels.foreach_get(px)
    px = px.reshape(TH, TW, 4)
    uvl = me.uv_layers.active.data
    for spec in opts["retouch"].split(";"):
        x, y, z, r = (float(v) for v in spec.split(","))
        near = []
        for f in me.polygons:
            c = sum((me.vertices[v].co for v in f.vertices), Vector()) / len(f.vertices)
            if (c - Vector((x, y, z))).length < r:
                uv = [uvl[l].uv.copy() for l in f.loop_indices]
                u = sum(uv, Vector((0.0, 0.0))) / len(uv)
                col = px[min(TH - 1, int(u.y * TH)), min(TW - 1, int(u.x * TW)), :3].copy()
                near.append((float(col.mean()), col, uv))
        lums = sorted(n[0] for n in near)
        skin = np.median(np.array([n[1] for n in near if n[0] >= lums[len(lums) // 2]]), axis=0)
        dark = [n for n in near if n[0] < 0.6 * float(skin.mean())]
        for _, _, uv in dark:
            # the face in the picture, and two pixels around it
            pts = np.array([(u.x * TW, u.y * TH) for u in uv])
            x0, y0 = (int(v) for v in np.floor(pts.min(axis=0)) - 3)
            x1, y1 = (int(v) for v in np.ceil(pts.max(axis=0)) + 3)
            x0, y0, x1, y1 = max(x0, 0), max(y0, 0), min(x1, TW - 1), min(y1, TH - 1)
            gx, gy = np.meshgrid(np.arange(x0, x1 + 1) + 0.5, np.arange(y0, y1 + 1) + 0.5)
            turn = 1.0 if np.cross(pts[1] - pts[0], pts[2] - pts[0]) > 0 else -1.0
            inside = np.ones(gx.shape, dtype=bool)
            for i in range(len(pts)):
                a, b = pts[i], pts[(i + 1) % len(pts)]
                e = ((b[0] - a[0]) * (gy - a[1]) - (b[1] - a[1]) * (gx - a[0])) * turn
                inside &= e / max(1e-9, math.hypot(b[0] - a[0], b[1] - a[1])) > -2.0
            px[y0:y1 + 1, x0:x1 + 1, :3][inside] = skin
        print("RETOUCH at %s: %d dark faces of %d painted %s" % (spec, len(dark), len(near), np.round(skin, 2)))
    img.pixels.foreach_set(px.ravel())
    img.update()
    img.pack()

# Mesh shut inside the body (a limb under its armour, scraps the remesher left): nothing
# shows it while the body stands as it was made, but a moving shoulder pushes it out
# through the skin (a black sliver on the chest). A face is inside when no line from
# it, in any of 400 directions from four points on it, gets out past the rest of the body.
bm = bmesh.new()
bm.from_mesh(M.data)
bm.faces.ensure_lookup_table()
tree = BVHTree.FromBMesh(bm)
rays = []
for i in range(400):
    z = 1.0 - 2.0 * (i + 0.5) / 400
    r, a = math.sqrt(1.0 - z * z), i * math.pi * (3.0 - math.sqrt(5.0))
    rays.append(Vector((r * math.cos(a), r * math.sin(a), z)))
inside = []
for f in bm.faces:
    c = f.calc_center_median()
    pts = [c] + [c + (v.co - c) * 0.8 for v in f.verts]
    if all(tree.ray_cast(p + d * 1e-4, d)[0] is not None for p in pts for d in rays):
        inside.append(f)
print("INSIDE faces %d of %d" % (len(inside), len(bm.faces)))
if "keep-inside" in opts or len(inside) > 0.25 * len(bm.faces):
    print("left alone")
elif inside:
    bmesh.ops.delete(bm, geom=inside, context="FACES")
    bm.to_mesh(M.data)
    M.data.update()
bm.free()
J = {b.name: b.head_local.copy() for b in A.data.bones}
vs = M.data.vertices
floor = min(v.co.z for v in vs)
height = max(v.co.z for v in vs) - floor
print("BODY height %.3f verts %d bones %d" % (height, len(vs), len(A.data.bones)))


def weights_of(group):
    g = M.vertex_groups.get(group)
    out = {}
    if g:
        for v in vs:
            for ge in v.groups:
                if ge.group == g.index and ge.weight > 0.0:
                    out[v.index] = ge.weight
    return out


def hand_frame(side, hw):
    """The hand as the mesh has it: wrist, which way the fingers point, which side the
    thumb is on, and how long it is."""
    wrist, elbow = J[side + "Hand"], J[side + "ForeArm"]
    P = np.array([vs[i].co for i, w in hw.items() if w > 0.5]) - np.array(wrist)
    f = np.array((wrist - elbow).normalized())
    proj = P @ f
    tips = P[proj > proj.max() * 0.85].mean(axis=0)
    u = tips / np.linalg.norm(tips)
    a = P @ u
    L = a.max()
    palm = P[(a > 0.1 * L) & (a < 0.7 * L)]
    q = palm - np.outer(palm @ u, u)
    q = q - q.mean(axis=0)
    _, vec = np.linalg.eigh(q.T @ q)
    t0 = vec[:, 2]                      # widest way across the hand
    b = P @ t0
    centre = b[a > 0.75 * L].mean()     # the four fingers
    low = b[a < 0.65 * L]
    t = t0 if (low.max() - centre) > (centre - low.min()) else -t0
    return Vector(u), Vector(t), float(L)


# 1. hands
hw = {s: weights_of(s + "Hand") for s in SIDES}
want = opts.get("hands", "auto")
for s in SIDES:
    u, t, L = hand_frame(s, hw[s])
    k = min(1.0, 0.118 * height / L) if want == "auto" else float(want)
    print("HAND %s length %.3f (%.3f of height) -> x%.2f" % (s, L, L / height, k))
    if k < 0.97:
        wrist = J[s + "Hand"]
        for i, w in hw[s].items():
            w = w * w * (3 - 2 * w)
            vs[i].co = wrist + (vs[i].co - wrist) * (1.0 + (k - 1.0) * w)
M.data.update()

# ------------------------------------------------------------- Mixamo's T-pose
if not clips:
    raise SystemExit("no clips given")


def load_clip(path):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.fbx(filepath=path)
    new = [o for o in bpy.data.objects if o not in before]
    X = next(o for o in new if o.type == "ARMATURE")
    hips = next(b.name for b in X.data.bones if b.name.endswith("Hips"))
    return X, new, hips[:-4], sc.render.fps


def unload(new):
    acts = [o.animation_data.action for o in new if o.animation_data and o.animation_data.action]
    for o in new:
        bpy.data.objects.remove(o)
    for a in acts:
        bpy.data.actions.remove(a)


X, new, pre, _ = load_clip(clips[0][1])
XW = X.matrix_world.copy()
JS = {b.name[len(pre):]: XW @ b.head_local for b in X.data.bones}
d = (JS["LeftForeArm"] - JS["LeftArm"]).normalized()
if d.x < 0.95:
    print("WARNING: %s does not rest in a T-pose (left arm points %.2f %.2f %.2f)" % (clips[0][1], d.x, d.y, d.z))

# 2. the body's limbs lined up with it, on paper: ALIGN[bone] is the turn in the room
# that takes the bone from the body's own rest to where a T-pose would hold it.
ALIGN = {n: Quaternion() for n in BODY}
for s in SIDES:
    chain = ("UpLeg", "Leg", "Foot", "ToeBase")
    r = Quaternion()
    for a, b in zip(chain, chain[1:]):
        have = r @ (J[s + b] - J[s + a])
        r = have.rotation_difference(JS[s + b] - JS[s + a]) @ r
        ALIGN[s + a] = r.copy()
    ALIGN[s + "ToeBase"] = r.copy()
    chain = ("Arm", "ForeArm", "Hand")
    r = Quaternion()
    for a, b in zip(chain, chain[1:]):
        have = r @ (J[s + b] - J[s + a])
        r = have.rotation_difference(JS[s + b] - JS[s + a]) @ r
        ALIGN[s + a] = r.copy()
    # the hand: fingers and thumb to where Mixamo's point
    u, t, L = hand_frame(s, hw[s])
    t = (t - u * t.dot(u)).normalized()
    tipS = sum((JS[s + "Hand" + f + "4"] for f in FINGERS[1:]), Vector()) / 4.0
    uS = (tipS - JS[s + "Hand"]).normalized()
    tS = JS[s + "HandIndex1"] - JS[s + "HandPinky1"]
    tS = (tS - uS * tS.dot(uS)).normalized()
    mA = Matrix((u, t, u.cross(t))).transposed()
    mS = Matrix((uS, tS, uS.cross(tS))).transposed()
    R = (mS @ mA.transposed()).to_quaternion()
    ALIGN[s + "Hand"] = R
    LS = max((JS[s + "Hand" + f + "4"] - JS[s + "Hand"]).dot(uS) for f in FINGERS[1:])
    k = L / LS
    palm = u.cross(t) * (1.0 if s == "Left" else -1.0)
    print("HAND %s fingers point %s thumb side %s palm faces %s ; Mixamo's finger bones x%.2f" % (
        s, tuple(round(c, 2) for c in u), tuple(round(c, 2) for c in t), tuple(round(c, 2) for c in palm), k))
    # 3. finger bones, laid where the body's own fingers are
    Ri = R.inverted()
    only(A)
    bpy.ops.object.mode_set(mode="EDIT")
    eb = A.data.edit_bones
    place = {}
    for f in FINGERS:
        prev = eb[s + "Hand"]
        for i in (1, 2, 3):
            n = s + "Hand" + f + str(i)
            head = J[s + "Hand"] + (Ri @ (JS[n] - JS[s + "Hand"])) * k
            tail = J[s + "Hand"] + (Ri @ (JS[s + "Hand" + f + str(i + 1)] - JS[s + "Hand"])) * k
            nb = eb.new(n)
            nb.head, nb.tail, nb.parent, nb.use_connect = head, tail, prev, False
            prev = nb
            place[n] = (head.copy(), tail.copy())
            ALIGN[n] = R.copy()
            BODY[n] = n
    bpy.ops.object.mode_set(mode="OBJECT")
    # and the hand's weight shared out: each vertex to the nearest bones
    wrist = J[s + "Hand"]
    segs = [(s + "Hand", wrist, place[s + "Hand" + f + "1"][0]) for f in FINGERS]
    segs += [(n, h, t2) for n, (h, t2) in place.items()]
    groups = {n: (M.vertex_groups.get(n) or M.vertex_groups.new(name=n)) for n in set(g[0] for g in segs)}
    for i, w in hw[s].items():
        p = vs[i].co
        near = {}
        for n, a, b in segs:
            ab = b - a
            x = max(0.0, min(1.0, (p - a).dot(ab) / max(ab.length_squared, 1e-12)))
            dd = (p - (a + ab * x)).length
            near[n] = min(near.get(n, 9.0), dd)
        best = sorted(near.items(), key=lambda kv: kv[1])[:3]
        ws = [1.0 / (dd + 0.004) ** 4 for _, dd in best]
        tot = sum(ws)
        groups[s + "Hand"].remove([i])
        for (n, _), x in zip(best, ws):
            if w * x / tot > 0.01:
                groups[n].add([i], w * x / tot, "REPLACE")
unload(new)
REST = {b.name: b.matrix_local.to_quaternion() for b in A.data.bones}
J = {b.name: b.head_local.copy() for b in A.data.bones}
TPOSE = {n: ALIGN[n] @ REST[n] for n in BODY}
order = sorted((b for b in A.data.bones if b.name in BODY), key=lambda b: len(b.parent_recursive))
out_arms = math.radians(float(opts.get("arms-out", "0")))


def swap(n):
    return "Right" + n[4:] if n.startswith("Left") else "Left" + n[5:] if n.startswith("Right") else n


def legs(joint, foot_z=None):
    n = 0.0
    for s in SIDES:
        n += (joint[s + "Leg"] - joint[s + "UpLeg"]).length + (joint[s + "Foot"] - joint[s + "Leg"]).length
        n += joint[s + "Foot"].z - (floor if foot_z is None else foot_z)
    return n / 2.0


LEG = legs(J)
MID = REST["Hips"].inverted() @ ((J["LeftUpLeg"] + J["RightUpLeg"]) * 0.5 - J["Hips"])


def pose(D, mid):
    """Bone turns for one moment. D: Mixamo bone -> its turn in the room away from the
    T-pose; mid: where the point between the hip joints goes."""
    world, basis = {}, {}
    for b in order:
        n = b.name
        w = D.get(BODY[n], Quaternion()) @ TPOSE[n]
        if out_arms and n in ("LeftArm", "RightArm"):
            # out from the chest, about the line the chest faces along
            fwd = world[b.parent.name] @ (REST[b.parent.name].inverted() @ Vector((0.0, -1.0, 0.0)))
            w = Quaternion(fwd, out_arms * (-1.0 if n == "LeftArm" else 1.0)) @ w
        world[n] = w
        if b.parent is None:
            basis[n] = REST[n].inverted() @ w
        else:
            p = b.parent.name
            basis[n] = (REST[p].inverted() @ REST[n]).inverted() @ world[p].inverted() @ w
    loc = REST["Hips"].inverted() @ (mid - world["Hips"] @ MID - J["Hips"])
    return basis, loc


def wear(basis, loc):
    for n, q in basis.items():
        A.pose.bones[n].rotation_quaternion = q
    A.pose.bones["Hips"].location = loc


# ------------------------------------------------------------------ pictures
shots = opts.get("shots")
if shots:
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
    cam.data.lens = 50
    bpy.ops.mesh.primitive_plane_add(size=12, location=(0, 0, floor))
    ground = bpy.context.active_object
    gm = bpy.data.materials.new("ground")
    gm.diffuse_color = (0.22, 0.22, 0.24, 1)
    ground.data.materials.append(gm)


def shot(tag, target=(0, 0.1, 0.85), dist=4.4, ang=28.0, elev=8.0, res=(420, 520)):
    if not shots:
        return
    a, e = math.radians(ang), math.radians(elev)
    tg = Vector(target)
    cam.location = tg + Vector((math.sin(a) * math.cos(e) * dist, -math.cos(a) * math.cos(e) * dist, math.sin(e) * dist))
    cam.rotation_euler = (tg - cam.location).to_track_quat("-Z", "Y").to_euler()
    sc.render.resolution_x, sc.render.resolution_y = res
    sc.render.filepath = shots + "_" + tag + ".png"
    bpy.ops.render.render(write_still=True)


wear(*pose({}, Vector((0.0, 0.0, floor + LEG))))
bpy.context.view_layer.update()
shot("tpose_front", ang=0.0, elev=0.0)
shot("tpose_top", target=(0, 0, 1.3), dist=4.4, ang=0.0, elev=89.0)
shot("tpose_side", ang=90.0, elev=0.0)

# ------------------------------------------------------------------ the clips
A.animation_data_create()
made = []
for name, path in clips:
    X, new, pre, fps = load_clip(path)
    act = X.animation_data.action
    XW = X.matrix_world.copy()
    restX = {b.name[len(pre):]: rot(XW @ b.matrix_local) for b in X.data.bones}
    jx = {b.name[len(pre):]: XW @ b.head_local for b in X.data.bones}
    d = (jx["LeftForeArm"] - jx["LeftArm"]).normalized()
    if d.x < 0.95:
        print("WARNING: %s does not rest in a T-pose; it will come out bent" % path)
    ratio = LEG / legs(jx, 0.0)
    fa, fb = act.frame_range
    if "cut-" + name in opts:
        t0, t1 = (float(x) for x in opts["cut-" + name].split("-"))
        fa, fb = fa + t0 * fps, min(fb, fa + t1 * fps)
    travel = float(opts.get("travel-" + name, "1"))
    mirror = "mirror-" + name in opts
    side = float(opts.get("side-" + name, travel))
    n = max(1, int(round((fb - fa) / fps * OUT_FPS)))
    keys = []
    start = None
    for i in range(n + 1):
        f = fa + i * fps / OUT_FPS
        sc.frame_set(int(math.floor(f)), subframe=f - math.floor(f))
        D = {}
        for pb in X.pose.bones:
            m = pb.name[len(pre):]
            D[m] = rot(XW @ pb.matrix) @ restX[m].inverted()
        mid = (XW @ X.pose.bones[pre + "LeftUpLeg"].head + XW @ X.pose.bones[pre + "RightUpLeg"].head) * 0.5
        if mirror:
            D = {swap(m): Quaternion((q.w, q.x, -q.y, -q.z)) for m, q in D.items()}
            mid.x = -mid.x
        if start is None:
            start = mid.copy()
            base = Vector((0.0, 0.0)) if math.hypot(start.x, start.y) > 0.2 else Vector((start.x, start.y)) * ratio
        mid = Vector((base.x + (mid.x - start.x) * ratio * side, base.y + (mid.y - start.y) * ratio * travel,
                      floor + mid.z * ratio))
        keys.append(pose(D, mid))
    unload(new)
    sc.render.fps = OUT_FPS
    if "centre-" + name in opts:
        # a stance that sways (a ginga) sways about the fighter's own spot, and not from it
        # towards the other corner
        at = [J["Hips"] + REST["Hips"] @ loc for _, loc in keys]
        xs, ys = [q.x for q in at], [q.y for q in at]
        shift = Vector((J["Hips"].x - (min(xs) + max(xs)) / 2.0, J["Hips"].y - (min(ys) + max(ys)) / 2.0, 0.0))
        keys = [(basis, loc + REST["Hips"].inverted() @ shift) for basis, loc in keys]
        print("CENTRE %s: sways %.2f m side to side and %.2f m back and forth, moved %.2f, %.2f" % (
            name, max(xs) - min(xs), max(ys) - min(ys), shift.x, shift.y))
    if "land-" + name in opts:
        # A knockdown ends with the body lying straight back (or straight forward) across the
        # spot the fighter stood on: a body lying askew is seen full length from one corner
        # and end on from the other, and one lying beside its spot has its head out of the
        # picture. The body is turned and carried there as it drops, and not after it is down.
        # (Joints only: the tips of Meshy's bones are nowhere near the body.)
        A.animation_data.action = None
        RH = REST["Hips"]
        spot = Vector((J["Hips"].x, J["Hips"].y, 0.0))

        def joints(key):
            wear(*key)
            bpy.context.view_layer.update()
            return {pb.name: A.matrix_world @ pb.head for pb in A.pose.bones}

        zs = [(RH @ loc).z for _, loc in keys]
        drop = zs[0] - min(zs)
        ks, k = [], 0.0
        for z in zs:
            k = max(k, min(1.0, (zs[0] - z) / drop)) if drop > 0.05 else 1.0
            ks.append(k * k * (3.0 - 2.0 * k))
        P = joints(keys[-1])
        d = P["head_end"] - (P["LeftFoot"] + P["RightFoot"]) * 0.5
        turn = 0.0
        if math.hypot(d.x, d.y) > 0.6:
            turn = (math.pi / 2.0 if d.y >= 0.0 else -math.pi / 2.0) - math.atan2(d.y, d.x)
            turn = (turn + math.pi) % (2.0 * math.pi) - math.pi

        def carried(key, k, shift):
            basis, loc = key
            q = Quaternion((0.0, 0.0, 1.0), turn * k)
            basis = dict(basis)
            basis["Hips"] = RH.inverted() @ (q @ (RH @ basis["Hips"]))
            at = spot + q @ (J["Hips"] + RH @ loc - spot) + shift * k
            return basis, RH.inverted() @ (at - J["Hips"])

        P = list(joints(carried(keys[-1], 1.0, Vector())).values())
        shift = Vector((spot.x - (min(q.x for q in P) + max(q.x for q in P)) / 2.0,
                        spot.y - (min(q.y for q in P) + max(q.y for q in P)) / 2.0, 0.0))
        keys = [carried(key, k, shift) for key, k in zip(keys, ks)]
        print("LAND %s: turned %.0f degrees, carried %.2f m to the side and %.2f m forward" % (
            name, math.degrees(turn), shift.x, -shift.y))
    hit = None
    if name == "strike" or name.startswith("spar"):
        # Where a strike lands: the moment a fist or a foot is furthest out in front of the spot
        # the fighter stands on. The app starts the loser's knockdown then, and has the fighter
        # stand and turn so that this point is on the loser (hit, reach and side in fighters.js).
        A.animation_data.action = None
        ends_of = [bn for bn in ("LeftHand", "RightHand", "LeftHandMiddle1", "RightHandMiddle1",
                                 "LeftFoot", "RightFoot", "LeftToeBase", "RightToeBase") if bn in A.pose.bones]
        best = (-9.0, 0, "", 0.0, 0.0)
        for i, key in enumerate(keys):
            wear(*key)
            bpy.context.view_layer.update()
            for bn in ends_of:
                q = A.matrix_world @ A.pose.bones[bn].head
                if q.z > floor + 0.35 * height and J["Hips"].y - q.y > best[0]:
                    best = (J["Hips"].y - q.y, i, bn, q.x - J["Hips"].x, q.z - floor)
        hit = best[1]
        ends = [J["Hips"] + REST["Hips"] @ keys[i][1] for i in (0, -1)]
        print("HIT %s: hit %.2f (key %d of %d), reach %.2f, side %.2f, up %.2f (%s, metres in front, to the fighter's left and above the floor); ends %.2f m forward and %.2f m aside of where it began" % (
            name, hit / OUT_FPS, hit, n, best[0], best[3], best[4], best[2], ends[0].y - ends[1].y, ends[1].x - ends[0].x))
    action = bpy.data.actions.new(name)
    A.animation_data.action = action
    last = {}
    for i, (basis, loc) in enumerate(keys):
        for bn, q in basis.items():
            if bn in last and last[bn].dot(q) < 0.0:
                q = -q
            last[bn] = q
            pb = A.pose.bones[bn]
            pb.rotation_quaternion = q
            pb.keyframe_insert("rotation_quaternion", frame=i)
        pb = A.pose.bones["Hips"]
        pb.location = loc
        pb.keyframe_insert("location", frame=i)
    print("CLIP %s %s: %d keys at %d a second (%.1fs), legs x%.2f, travel x%.2f" % (name, os.path.basename(path), n + 1, OUT_FPS, n / OUT_FPS, ratio, travel))
    if shots:
        for j in range(6):
            fr = round(n * j / 5)
            sc.frame_set(fr)
            shot("%s_%d" % (name, j))
        if hit is not None:
            sc.frame_set(hit)
            shot("%s_hit" % name)
        if "shots-only" not in opts:
            sc.frame_set(round(n * 0.5))
            shot("%s_close" % name, target=(0, 0, 1.15), dist=2.3, ang=20.0, elev=5.0)
    made.append((name, action, n))

if "shots-only" in opts:
    raise SystemExit(0)
# each clip on its own track, which is what the exporter names the animations by
A.animation_data.action = None
for name, action, n in made:
    tr = A.animation_data.nla_tracks.new()
    tr.name = name
    st = tr.strips.new(name, 0, action)
    if hasattr(st, "action_slot") and action.slots and st.action_slot is None:
        st.action_slot = action.slots[0]
for pb in A.pose.bones:
    pb.rotation_quaternion = Quaternion()
    pb.location = Vector()
sc.frame_start, sc.frame_end = 0, max(n for _, _, n in made)
sc.frame_set(0)
if shots:
    bpy.data.objects.remove(ground)
for o in bpy.data.objects:
    if o.name in bpy.context.view_layer.objects:
        o.select_set(o in (A, M))
bpy.context.view_layer.objects.active = A
bpy.ops.export_scene.gltf(filepath=dst, export_format="GLB", use_selection=True, export_animations=True,
                          export_animation_mode="NLA_TRACKS", export_force_sampling=True, export_frame_range=False,
                          export_tangents=False, export_morph=False, export_skins=True, export_yup=True)
print("WROTE", dst, os.path.getsize(dst) // 1024, "KB")
