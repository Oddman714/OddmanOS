"""Models every Hub device in 3D and renders it from 17 angles. Needs Blender's Python module: pip install --target /tmp/bpy bpy
Run: python3 tools/devices3d.py <out folder> <samples> <size> <frames> [kinds...]"""
import sys, math, os
sys.path.insert(0, os.environ.get('BPY', '/tmp/bpy'))
import bpy, bmesh
from mathutils import Vector
from PIL import Image
OUT, SAMP, SIZE, FRAMES = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), int(sys.argv[4]); ONLY = sys.argv[5:]
S = bpy.context.scene; rad = math.radians

def wall(path, w, h, seed=0):
    import numpy as np
    y, x = np.mgrid[0:h, 0:w].astype('f4'); x /= w; y /= h; c = np.array([[.16, .62, 1], [.30, .26, .98], [.95, .36, .70], [1, .66, .42]], 'f4')
    f = np.clip(.15 + .95 * (x * .62 + y * .5) + .13 * np.sin(x * 5 + y * 3 + seed), 0, .999) * 3; i = f.astype(int); k = (f - i)[..., None]; k = k * k * (3 - 2 * k); o = c[i] * (1 - k) + c[np.minimum(i + 1, 3)] * k
    for n, (a, b, s) in enumerate([(.60, .15, 1), (.74, .13, -1), (.88, .10, 1)]):
        e = a + b * np.sin(x * 4.2 + n * 1.7 + seed) + s * .16 * (x - .5); m = np.clip((y - e) * 260, 0, 1)[..., None]; sh = np.exp(-np.clip(y - e, 0, 1) * 7)[..., None]; o = o * (1 - m) + (o * (.66 - .10 * n) + np.array([.10, .05, .30]) * .5 + sh * .22) * m
    Image.fromarray((np.clip(o, 0, 1) * 255).astype('uint8')).save(path)
for n, (w, h) in {'wide': (1200, 750), 'tall': (600, 1240), 'tv': (1280, 720)}.items(): wall(f'/tmp/dev/{n}.png', w, h, {'wide': 0, 'tall': 1.4, 'tv': 2.6}[n])

def mat(name, col, metal=0., rough=.4, emit=None, power=0., trans=0., coat=0., img=None, bump=0.):
    m = bpy.data.materials.new(name); m.use_nodes = True; n = m.node_tree; b = n.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Metallic'].default_value = metal; b.inputs['Roughness'].default_value = rough; b.inputs['Coat Weight'].default_value = coat; b.inputs['Coat Roughness'].default_value = .04; b.inputs['Transmission Weight'].default_value = trans
    if emit: b.inputs['Emission Color'].default_value = (*emit, 1); b.inputs['Emission Strength'].default_value = power; m['glow'] = power
    if img:
        t = n.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(img); n.links.new(t.outputs[0], b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value = power; m['glow'] = power
    if bump:
        x = n.nodes.new('ShaderNodeTexVoronoi'); x.inputs['Scale'].default_value = bump; u = n.nodes.new('ShaderNodeBump'); u.inputs['Strength'].default_value = .55; u.inputs['Distance'].default_value = .02; n.links.new(x.outputs[0], u.inputs['Height']); n.links.new(u.outputs[0], b.inputs['Normal'])
    return m
M = {}
def mats():
    M.clear(); M.update(alu=mat('alu', (.90, .91, .94), 1, .30), dalu=mat('dalu', (.30, .31, .35), 1, .30), chrome=mat('chrome', (.92, .93, .95), 1, .08), dark=mat('dark', (.022, .023, .030), 0, .36, coat=.35), blk=mat('blk', (.006, .006, .009), 0, .08, coat=1), white=mat('white', (.60, .61, .65), 0, .30, coat=.5), soft=mat('soft', (.50, .51, .56), 0, .5), key=mat('key', (.018, .018, .024), 0, .55),
        wide=mat('wide', (0, 0, 0), 0, .12, img='/tmp/dev/wide.png', power=1.0, coat=.35), tall=mat('tall', (0, 0, 0), 0, .12, img='/tmp/dev/tall.png', power=1.0, coat=.35), tv=mat('tv', (0, 0, 0), 0, .12, img='/tmp/dev/tv.png', power=1.0, coat=.35), led=mat('led', (.1, .1, .1), emit=(.16, 1, .45), power=2.4), cyan=mat('cyan', (.02, .1, .14), emit=(.03, .62, 1), power=1.7), vio=mat('vio', (.05, .02, .14), emit=(.34, .14, 1), power=2.1), pink=mat('pink', (.14, .02, .08), emit=(1, .10, .48), power=1.7), warm=mat('warm', (1, .9, .7), emit=(1, .70, .32), power=9), sky=mat('sky', (.42, .58, .84), 1, .30), fab=mat('fab', (.030, .032, .045), 0, .85, bump=70), glass=mat('glass', (.75, .82, .9), 0, .03, trans=1), smoke=mat('smoke', (.10, .11, .16), 0, .02, trans=1, coat=1), paper=mat('paper', (.68, .68, .71), 0, .8), brass=mat('brass', (.95, .62, .22), 1, .25), orange=mat('orange', (1, .28, .05), 0, .35, coat=.6))
root = None
def add(o, m, bevel=0., seg=5, smooth=True):
    o.data.materials.clear(); o.data.materials.append(M[m]); o.parent = root
    if bevel: x = o.modifiers.new('b', 'BEVEL'); x.width = bevel; x.segments = seg; x.limit_method = 'ANGLE'; x.angle_limit = rad(40); x.harden_normals = False
    if smooth: o.data.shade_smooth()
    if bevel: w = o.modifiers.new('w', 'WEIGHTED_NORMAL'); w.keep_sharp = False; w.weight = 60
    return o
def mesh(bm, name='m'): d = bpy.data.meshes.new(name); bm.normal_update(); bm.to_mesh(d); bm.free(); o = bpy.data.objects.new(name, d); S.collection.objects.link(o); return o
def slab(w, h, t, r, m, at=(0, 0, 0), rot=(0, 0, 0), bevel=.02, uv=False, seg=5):
    """A rounded rectangle w by h lying flat, t thick, corner radius r."""
    bm = bmesh.new(); p = []; r = min(r, w / 2 - 1e-4, h / 2 - 1e-4); n = 14
    for cx, cy, a in ((w / 2 - r, h / 2 - r, 0), (-w / 2 + r, h / 2 - r, 90), (-w / 2 + r, -h / 2 + r, 180), (w / 2 - r, -h / 2 + r, 270)):
        for i in range(n + 1): q = rad(a + 90 * i / n); p.append(bm.verts.new((cx + r * math.cos(q), cy + r * math.sin(q), -t / 2)))
    f = bm.faces.new(p)
    if t > 1e-4: g = bmesh.ops.extrude_face_region(bm, geom=[f]); bmesh.ops.translate(bm, verts=[v for v in g['geom'] if isinstance(v, bmesh.types.BMVert)], vec=(0, 0, t)); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if uv:
        l = bm.loops.layers.uv.new()
        for q in bm.faces:
            for k in q.loops: k[l].uv = (k.vert.co.x / w + .5, k.vert.co.y / h + .5)
    o = add(mesh(bm), m, bevel if t > 1e-4 else 0, seg); o.location = at; o.rotation_euler = [rad(x) for x in rot]; return o
def box(sx, sy, sz, m, at=(0, 0, 0), bevel=.05, rot=(0, 0, 0), seg=6): bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.object; o.scale = (sx, sy, sz); bpy.ops.object.transform_apply(location=False, rotation=False, scale=True); add(o, m, bevel, seg); o.location = at; o.rotation_euler = [rad(x) for x in rot]; return o
def cyl(r, h, m, at=(0, 0, 0), rot=(0, 0, 0), bevel=.03, r2=None, n=96): bpy.ops.mesh.primitive_cone_add(vertices=n, radius1=r, radius2=r if r2 is None else r2, depth=h); o = bpy.context.object; add(o, m, bevel, 6); o.location = at; o.rotation_euler = [rad(x) for x in rot]; return o
def tor(R, r, m, at=(0, 0, 0), rot=(0, 0, 0)): bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=120, minor_segments=20); o = bpy.context.object; add(o, m); o.location = at; o.rotation_euler = [rad(x) for x in rot]; return o
def ball(r, m, at=(0, 0, 0), sc=(1, 1, 1)): bpy.ops.mesh.primitive_uv_sphere_add(segments=96, ring_count=48, radius=r); o = bpy.context.object; add(o, m); o.location = at; o.scale = sc; return o
def lathe(pts, m, at=(0, 0, 0)):
    bm = bmesh.new(); n = 96; rows = [[bm.verts.new((r * math.cos(2 * math.pi * i / n), r * math.sin(2 * math.pi * i / n), z)) for i in range(n)] for r, z in pts]
    for a, b in zip(rows, rows[1:]):
        for i in range(n): bm.faces.new((a[i], a[(i + 1) % n], b[(i + 1) % n], b[i]))
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4); o = add(mesh(bm), m); s = o.modifiers.new('s', 'SUBSURF'); s.levels = s.render_levels = 1; o.location = at; return o
def text(t, size, m, at, rot): c = bpy.data.curves.new('t', 'FONT'); c.body = t; c.size = size; c.align_x = c.align_y = 'CENTER'; o = bpy.data.objects.new('t', c); S.collection.objects.link(o); c.materials.append(M[m]); o.parent = root; o.location = at; o.rotation_euler = [rad(x) for x in rot]; return o
def panel(w, h, t, r, body, face, at, tilt=0, rim=.05, scr=True):
    """A standing screen facing the viewer, leaning back by tilt."""
    a = rad(tilt); up = Vector((0, math.sin(a), math.cos(a))); fr = Vector((0, -math.cos(a), math.sin(a))); c = Vector(at) + up * (h / 2); R = (90 - tilt, 0, 0)
    slab(w, h, t, r, body, c, R, min(.03, t * .32)); slab(w - rim * .5, h - rim * .5, .004, r - rim * .2, 'blk', c + fr * (t / 2 + .001), R, 0)
    if scr: slab(w - rim * 2, h - rim * 2, 0, max(.02, r - rim), face, c + fr * (t / 2 + .0045), R, 0, uv=True)
    return c, up, fr, R

def laptop():
    slab(3.24, 2.24, .105, .20, 'alu', (0, 0, .07), bevel=.035); slab(2.86, 1.02, .004, .06, 'dalu', (0, .36, .1235), bevel=0)
    for r in range(5):
        n = 14 if r < 4 else 0
        for i in range(n): slab(.172, .158, .02, .03, 'key', (-1.30 + i * .2, .76 - r * .2, .128), bevel=.006, seg=2)
    for x, w in ((-1.2, .37), (-.76, .37), (0, 1.06), (.76, .37), (1.2, .37)): slab(w, .158, .02, .03, 'key', (x, -.04, .128), bevel=.006, seg=2)
    slab(1.26, .74, .003, .06, 'soft', (0, -.62, .1235), bevel=0).data.materials[0] = M['alu']; cyl(.05, 2.7, 'dalu', (0, 1.08, .12), (0, 90, 0), .01)
    panel(3.24, 2.12, .062, .17, 'alu', 'wide', (0, 1.10, .13), 17, .055); return dict(z=1.05, d=5.5, up=13, k=1.44)
def desktop():
    slab(2.5, 2.5, .92, .62, 'alu', (0, 0, .60), bevel=.13, seg=10); slab(2.2, 2.2, .1, .55, 'dark', (0, 0, .10), bevel=.02)
    for x in (-.78, -.50): slab(.075, .23, .02, .037, 'blk', (x, -1.246, .55), (90, 0, 0), .004)
    slab(.42, .06, .02, .03, 'blk', (0, -1.246, .52), (90, 0, 0), .004); ball(.026, 'led', (.88, -1.245, .52)); cyl(.075, .02, 'blk', (.60, -1.246, .52), (90, 0, 0), .004); return dict(z=.55, d=4.6, up=22)
def allinone():
    slab(1.25, 1.05, .05, .12, 'alu', (0, .30, .04), bevel=.02); box(.95, .06, 1.15, 'alu', (0, .52, .62), .02, (-9, 0, 0)); c, up, fr, R = panel(3.9, 2.66, .10, .11, 'sky', 'wide', (0, .28, .62), 6, .10, False)
    slab(3.88, .46, .012, .02, 'sky', c + fr * .053 - up * 1.085, R, .003); slab(3.62, 1.98, 0, .03, 'wide', c + fr * .060 + up * .20, R, 0, uv=True); return dict(z=1.75, d=6.6, up=8)
def tower():
    box(1.42, 2.9, 3.0, 'dark', (0, 0, 1.60), .07); box(.02, 2.62, 2.72, 'smoke', (.722, 0, 1.60), .006); box(.016, 2.5, 2.6, 'blk', (.700, 0, 1.60), .004); slab(1.24, 2.80, .02, .07, 'blk', (0, -1.452, 1.60), (90, 0, 0), .006)
    for k, z in enumerate((.80, 1.60, 2.40)):
        for q, (p, R, ax) in enumerate((((0, -1.475, z), .34, (90, 0, 0)), )):
            tor(R, .030, ('cyan', 'vio', 'pink')[k], p, ax); cyl(.10, .05, 'dalu', p, ax, .012)
            for i in range(9): o = box(.25, .010, .10, 'dalu', p, .004); a = rad(40 * i); o.rotation_euler = (rad(24), -a, 0); o.location = Vector(p) + Vector((math.cos(a) * .20, .01, math.sin(a) * .20))
    for y, z, w, h, m in ((-.2, 2.25, 1.5, .10, 'vio'), (.15, 1.22, 1.8, .34, 'dalu'), (.15, 1.22, 1.55, .05, 'cyan'), (.75, 2.2, .5, .9, 'dalu')): box(.03, w, h, m, (.716, y, z), .01)
    slab(1.1, .04, .01, .02, 'chrome', (0, -1.2, 3.103), bevel=.002); cyl(.05, .03, 'chrome', (.45, -1.2, 3.11), bevel=.008); ball(.016, 'led', (.30, -1.2, 3.105))
    for x in (-.5, .5):
        for y in (-1.2, 1.2): box(.22, .3, .1, 'key', (x, y, .05), .02)
    return dict(z=1.55, d=7.0, up=10, yaw=-32)
def phone():
    c, up, fr, R = panel(1.56, 3.26, .165, .30, 'dalu', 'tall', (0, 0, .02), 0, .048); slab(.44, .125, .004, .06, 'blk', c + fr * .09 + up * 1.46, R, 0)
    for z, h in ((2.45, .34), (2.0, .34)): box(.022, .06, h, 'dalu', (-.785, 0, z), .01)
    box(.022, .06, .52, 'dalu', (.785, 0, 2.2), .01); return dict(z=1.65, d=6.1, up=5, yaw=-16)
def tablet(): panel(2.5, 3.3, .12, .20, 'alu', 'tall', (0, 0, .02), 0, .11); return dict(z=1.67, d=6.4, up=5, yaw=-14)
def tv():
    panel(4.9, 2.82, .09, .035, 'dark', 'tv', (0, 0, .26), 0, .035)
    for x in (-1.75, 1.75): box(.07, .95, .05, 'dalu', (x, 0, .05), .02); box(.07, .07, .30, 'dalu', (x, 0, .17), .015)
    return dict(z=1.62, d=7.6, up=6)
def printer():
    box(3.0, 2.35, .78, 'white', (0, 0, .95), .16, seg=10); box(2.94, 2.28, .55, 'dark', (0, .02, .36), .10); box(2.5, 1.9, .16, 'white', (0, .12, 1.42), .06); slab(2.2, .30, .03, .05, 'blk', (0, -1.17, .60), (90, 0, 0), .006); slab(1.75, 1.05, .012, .02, 'paper', (0, -1.42, .50), (6, 0, 0), .002); slab(1.85, .75, .05, .08, 'dark', (0, -1.42, .42), (6, 0, 0), .015)
    box(2.0, .05, .95, 'white', (0, 1.0, 1.85), .02, (-18, 0, 0)); slab(1.7, 1.15, .012, .02, 'paper', (0, .93, 2.02), (72, 0, 0), .002); slab(.92, .42, .03, .05, 'blk', (-.82, -1.08, 1.36), (38, 0, 0), .008); slab(.82, .32, 0, .03, 'wide', (-.82, -1.093, 1.375), (38, 0, 0), 0, uv=True); ball(.03, 'led', (1.15, -1.10, 1.24)); return dict(z=1.12, d=6.7, up=16, yaw=-20)
def speaker():
    h = 1.9; R = 1.0; p = [(0, 0), (R * .86, 0)] + [(R - .14 + .14 * math.sin(rad(a)), .14 - .14 * math.cos(rad(a))) for a in range(15, 91, 15)] + [(R * 1.03, h * .5)] + [(R - .2 + .2 * math.cos(rad(a)), h - .2 + .2 * math.sin(rad(a))) for a in range(0, 91, 15)] + [(R * .72, h + .004)]
    lathe(p, 'fab'); cyl(.76, .03, 'blk', (0, 0, h - .002), bevel=.012); tor(.50, .028, 'vio', (0, 0, h + .014)); tor(.36, .022, 'cyan', (0, 0, h + .014)); tor(.23, .018, 'pink', (0, 0, h + .014)); tor(1.0, .022, 'dalu', (0, 0, .08)); return dict(z=.98, d=4.9, up=24)
def light():
    p = [(0, 3.02)] + [(1.0 * math.sin(rad(a)), 2.02 + 1.0 * math.cos(rad(a))) for a in range(12, 112, 10)] + [(.80, 1.42), (.62, 1.12), (.48, .92), (.44, .82)]; lathe(p, 'bulb'); cyl(.46, .10, 'chrome', (0, 0, .80), bevel=.02)
    for i in range(4): tor(.395, .05, 'chrome', (0, 0, .70 - i * .125), (3, 0, 0))
    cyl(.38, .52, 'chrome', (0, 0, .50), bevel=.02); cyl(.32, .16, 'blk', (0, 0, .18), bevel=.04, r2=.38); cyl(.12, .08, 'brass', (0, 0, .07), bevel=.02); return dict(z=1.52, d=6.2, up=6)
def plug():
    slab(2.1, 2.1, 1.0, .56, 'white', (0, 0, 1.12), (90, 0, 0), .16, seg=10); cyl(.72, .10, 'soft', (0, -.47, 1.12), (90, 0, 0), .03); cyl(.62, .06, 'white', (0, -.50, 1.12), (90, 0, 0), .02)
    for x in (-.2, .2): slab(.10, .36, .02, .03, 'blk', (x, -.532, 1.24), (90, 0, 0), 0)
    cyl(.10, .02, 'blk', (0, -.532, .84), (90, 0, 0), 0); slab(.46, .055, .02, .027, 'led', (0, -.507, .28), (90, 0, 0), .004); return dict(z=1.1, d=4.9, up=9, yaw=-24)
def climate():
    cyl(1.5, .34, 'chrome', (0, 0, 1.5), (90, 0, 0), .08); cyl(1.38, .06, 'blk', (0, -.18, 1.5), (90, 0, 0), .025); tor(1.12, .012, 'dalu', (0, -.213, 1.5), (90, 0, 0)); n = 60
    for i in range(n + 1):
        a = rad(225 - 270 * i / n); on = i < n * .62; box(.018 if not on else .030, .012, .15 if on else .11, ('cyan' if i < 13 else 'vio' if i < 26 else 'pink') if on else 'dalu', (1.10 * math.cos(a), -.214, 1.5 + 1.10 * math.sin(a)), 0, (0, 90 - math.degrees(a), 0))
    return dict(z=1.5, d=5.4, up=4, yaw=-18)
def vacuum():
    R = 1.7; lathe([(0, .10), (R - .16, .10), (R - .03, .17), (R, .30), (R, .44), (R - .04, .58), (R - .16, .66), (R - .4, .685), (0, .69)], 'dark'); tor(R - .012, .022, 'dalu', (0, 0, .38)); cyl(1.18, .012, 'blk', (0, 0, .692), bevel=.004); tor(1.19, .014, 'chrome', (0, 0, .694)); cyl(.42, .22, 'dark', (0, .42, .80), bevel=.05); cyl(.36, .02, 'chrome', (0, .42, .915), bevel=.006); tor(.425, .018, 'cyan', (0, .42, .77)); slab(.62, .15, .012, .075, 'dalu', (0, -.62, .70), bevel=.003); ball(.034, 'led', (-.14, -.62, .708), (1, 1, .3)); ball(.034, 'cyan', (.14, -.62, .708), (1, 1, .3)); return dict(z=.42, d=6.1, up=33)
def washer():
    box(2.7, 2.5, 3.5, 'white', (0, 0, 1.85), .09); slab(2.5, .56, .02, .04, 'blk', (0, -1.256, 3.22), (90, 0, 0), .006); slab(.86, .34, 0, .03, 'wide', (.62, -1.268, 3.22), (90, 0, 0), 0, uv=True); cyl(.17, .12, 'chrome', (-.30, -1.31, 3.22), (90, 0, 0), .03); slab(.62, .30, .015, .03, 'dalu', (-.88, -1.266, 3.22), (90, 0, 0), .004); tor(.98, .13, 'chrome', (0, -1.27, 1.62), (90, 0, 0)); cyl(.92, .10, 'blk', (0, -1.26, 1.62), (90, 0, 0), .02); o = ball(.86, 'smoke', (0, -1.22, 1.62), (1, .30, 1)); tor(.56, .02, 'cyan', (0, -1.315, 1.62), (90, 0, 0)); tor(.40, .015, 'vio', (0, -1.317, 1.62), (90, 0, 0))
    for x in (-1.1, 1.1): cyl(.12, .1, 'key', (x, -.95, .05), bevel=.02)
    return dict(z=1.82, d=7.9, up=8, yaw=-22)
def camera():
    cyl(.86, .11, 'white', (0, 0, .07), bevel=.045); cyl(.11, .62, 'alu', (0, .06, .40), bevel=.02); o = ball(1.0, 'white', (0, 0, 1.62)); slab(1.52, 1.30, .10, .60, 'blk', (0, -.80, 1.66), (90, 0, 0), .04); 
    ball(.98, 'white', (0, .03, 1.62)); cyl(.80, .34, 'blk', (0, -.80, 1.66), (90, 0, 0), .10); cyl(.44, .06, 'dalu', (0, -.965, 1.66), (90, 0, 0), .02); cyl(.34, .06, 'blk', (0, -.985, 1.66), (90, 0, 0), .02); ball(.27, 'lens', (0, -.95, 1.66), (1, .45, 1)); tor(.35, .012, 'cyan', (0, -1.01, 1.66), (90, 0, 0)); ball(.028, 'led', (0, -.975, 2.18)); return dict(z=1.32, d=5.5, up=8, yaw=-24)
def maker():
    box(3.0, 2.8, .34, 'dark', (0, 0, .22), .07); slab(.80, .22, .02, .04, 'blk', (.75, -1.405, .24), (90, 0, 0), .004); slab(.70, .14, 0, .02, 'wide', (.75, -1.417, .24), (90, 0, 0), 0, uv=True)
    for x in (-1.36, 1.36): box(.16, .18, 3.0, 'alu', (x, .3, 1.85), .03)
    box(2.9, .18, .18, 'alu', (0, .3, 3.36), .03); box(2.9, .14, .16, 'dalu', (0, .22, 2.26), .03); box(.56, .48, .66, 'dark', (.12, .0, 2.24), .08); cyl(.16, .02, 'chrome', (.12, -.246, 2.32), (90, 0, 0), .005); tor(.17, .014, 'cyan', (.12, -.25, 2.32), (90, 0, 0)); cyl(.03, .2, 'brass', (.12, 0, 1.84), (180, 0, 0), .004, r2=.09); slab(2.3, 2.3, .07, .08, 'dalu', (0, -.05, .52), bevel=.02); slab(2.2, 2.2, .02, .06, 'blk', (0, -.05, .565), bevel=.004)
    n = 13
    for i in range(n): k = i / (n - 1); o = slab(1.0 - .30 * math.sin(k * math.pi), 1.0 - .30 * math.sin(k * math.pi), .088, .28, 'orange', (.12, 0, .62 + i * .086), (0, 0, k * 70), .025, seg=3)
    return dict(z=1.68, d=7.7, up=12, yaw=-20, k=1.36)
def sensor(): cyl(1.25, .44, 'white', (0, 0, 1.3), (90, 0, 0), .15); cyl(.86, .04, 'soft', (0, -.215, 1.3), (90, 0, 0), .015); tor(.86, .013, 'chrome', (0, -.225, 1.3), (90, 0, 0)); tor(.20, .022, 'cyan', (0, -.238, 1.3), (90, 0, 0)); ball(.05, 'led', (0, -.235, 1.3)); return dict(z=1.3, d=4.8, up=6, yaw=-24)
def router():
    slab(3.0, 1.7, .46, .36, 'white', (0, 0, .36), bevel=.13, seg=10); slab(2.2, .05, .01, .025, 'cyan', (0, -.855, .36), (90, 0, 0), .003)
    for x in (-1.15, -.4, .4, 1.15): cyl(.075, 1.7, 'white', (x, .72, 1.35), (0, x * 4, 0), .03, r2=.055); cyl(.10, .2, 'soft', (x, .72, .55), bevel=.03)
    return dict(z=1.02, d=6.3, up=15, yaw=-16)
def lock():
    slab(1.75, 3.0, .42, .62, 'dalu', (0, 0, 1.65), (90, 0, 0), .10, seg=8); cyl(.62, .34, 'chrome', (0, -.32, 1.18), (90, 0, 0), .06); slab(.24, .92, .16, .11, 'alu', (0, -.52, 1.18), (90, 0, 28), .04); slab(1.2, .92, .02, .24, 'blk', (0, -.215, 2.44), (90, 0, 0), .006)
    for i in range(6): ball(.055, 'cyan', (-.32 + .32 * (i % 3), -.226, 2.58 - .28 * (i // 3)), (1, .2, 1))
    return dict(z=1.65, d=6.0, up=6, yaw=-24)
def thing(): box(2.0, 2.0, 2.0, 'white', (0, 0, 1.1), .42, seg=12); slab(1.0, .07, .02, .035, 'cyan', (0, -1.0, 1.1), (90, 0, 0), .004); slab(1.0, .07, .02, .035, 'vio', (1.0, 0, 1.1), (90, 0, 90), .004); return dict(z=1.1, d=5.2, up=17, yaw=-28)
ALL = dict(laptop=laptop, desktop=desktop, allinone=allinone, tower=tower, phone=phone, tablet=tablet, tv=tv, printer=printer, speaker=speaker, light=light, plug=plug, climate=climate, vacuum=vacuum, washer=washer, camera=camera, maker=maker, sensor=sensor, router=router, lock=lock, thing=thing)

def studio():
    w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; n = w.node_tree; g = n.nodes.new('ShaderNodeTexGradient'); t = n.nodes.new('ShaderNodeTexCoord'); m = n.nodes.new('ShaderNodeMapping'); m.inputs['Rotation'].default_value = (0, rad(90), 0); m.inputs['Location'].default_value = (.5, 0, 0); r = n.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].color = (.10, .10, .17, 1); r.color_ramp.elements[1].color = (.62, .66, .80, 1); n.links.new(t.outputs['Generated'], m.inputs[0]); n.links.new(m.outputs[0], g.inputs[0]); n.links.new(g.outputs[0], r.inputs[0]); n.links.new(r.outputs[0], n.nodes['Background'].inputs[0]); n.nodes['Background'].inputs[1].default_value = .62
    def area(at, to, size, p, col=(1, 1, 1), sy=None):
        l = bpy.data.lights.new('a', 'AREA'); l.energy = p; l.size = size; l.color = col
        if sy: l.shape = 'RECTANGLE'; l.size_y = sy
        o = bpy.data.objects.new('a', l); S.collection.objects.link(o); o.location = at; o.rotation_euler = (Vector(to) - Vector(at)).to_track_quat('-Z', 'Y').to_euler()
    area((-4.2, -4.6, 6.5), (0, 0, 1), 3.4, 520, (1, .985, .96)); area((5.2, -2.6, 3.6), (0, 0, 1.2), 1.0, 210, (.80, .88, 1), 4.6); area((-5.4, 2.6, 2.6), (0, 0, 1.2), 1.1, 260, (.66, .62, 1), 4.6); area((4.4, 4.2, 4.6), (0, 0, 1.2), 2.2, 330, (1, .72, .86)); area((0, -7, 1.6), (0, 0, 1.2), 4.5, 90)
def setup():
    S.render.engine = 'CYCLES'; S.cycles.device = 'CPU'; S.cycles.samples = SAMP; S.cycles.use_adaptive_sampling = True; S.cycles.adaptive_threshold = .02; S.cycles.use_denoising = True; S.cycles.max_bounces = 7; S.cycles.caustics_reflective = S.cycles.caustics_refractive = False; S.render.resolution_x = SIZE; S.render.resolution_y = int(SIZE * .84); S.render.film_transparent = True; S.view_settings.view_transform = 'Standard'; S.view_settings.look = 'None'; S.render.image_settings.file_format = 'PNG'; S.render.image_settings.color_mode = 'RGBA'; S.render.use_persistent_data = True; S.cycles.sample_clamp_indirect = 4
import os; HALF = os.environ.get('HALF')  # HALF: the views halfway between the main ones, used only while turning
for kind in ONLY or ALL:
    bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; mats(); M['bulb'] = mat('bulb', (.62, .60, .56), 0, .14, emit=(1, .50, .13), power=.72, coat=1); M['paperglow'] = mat('paperglow', (1, 1, 1), emit=(1, 1, 1), power=1.6); M['lens'] = mat('lens', (.05, .03, .16), 0, .03, emit=(.18, .10, .60), power=.5, coat=1)
    root = bpy.data.objects.new('root', None); S.collection.objects.link(root); setup(); studio(); v = ALL[kind](); cam = bpy.data.cameras.new('c'); cam.lens = 62; o = bpy.data.objects.new('c', cam); S.collection.objects.link(o); S.camera = o; d = v['d'] * v.get('k', 1.27); a = rad(v['up']); o.location = (0, -d * math.cos(a), v['z'] + d * math.sin(a)); o.rotation_euler = (Vector((0, 0, v['z'])) - o.location).to_track_quat('-Z', 'Y').to_euler(); base = v.get('yaw', -14)
    for i in range(FRAMES):
        k = 0 if FRAMES == 1 else (i + .5) / FRAMES * 2 - 1 if HALF else i / (FRAMES - 1) * 2 - 1; root.rotation_euler[2] = rad(base + k * 38); S.render.filepath = f'{OUT}/{kind}-{i:02d}.png'; bpy.ops.render.render(write_still=True)
    if HALF or FRAMES == 1: print('DONE', kind, flush=True); continue
    root.rotation_euler[2] = rad(base)
    for m in bpy.data.materials:
        if 'glow' in m and m.name not in ('paperglow',): m.node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = m['glow'] * (.03 if m.name != 'bulb' else 0)
    S.render.filepath = f'{OUT}/{kind}-off.png'; bpy.ops.render.render(write_still=True); print('DONE', kind, flush=True)
