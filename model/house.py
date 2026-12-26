# Vinit's digital home, modelled in Blender. To change the house, edit this file, then from model/:
#   pip install "bpy==5.2.6" scipy opencv-python-headless pillow      (needs Python 3.13)
#   npm i @gltf-transform/core@4 @gltf-transform/functions@4 @gltf-transform/extensions@4 meshoptimizer
#   python house.py preview                                           quick pictures: r_all.png and one per room
#   for n in ext projects story coverage follow; do SPP=64 python house.py bake $n; done      (about 10 minutes)
#   python finish.py . ../house                                       clean the baked pictures
#   node pack.mjs ../house/house.glb.gz g_ext.glb g_projects.glb g_story.glb g_coverage.glb g_follow.glb
import bpy, math, sys, random
from math import pi, sin, cos, radians as rad
from mathutils import Vector, Matrix
MODE = sys.argv[1] if len(sys.argv) > 1 else 'preview'
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
random.seed(4)
BLUE, RED, YELLOW, GREEN = '#3d3dff', '#e8392a', '#f5a623', '#34a853'
INK, CREAM, WOOD = '#1b1b22', '#fff4e6', '#f2c08a'

def lin(h):
    c = [int(h[i:i+2], 16) / 255 for i in (1, 3, 5)]
    return [x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c] + [1]
mats = {}
def mat(color, emit=0):
    k = (color, emit)
    if k in mats: return mats[k]
    m = bpy.data.materials.new(color); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = lin(color); b.inputs['Roughness'].default_value = .42
    if emit:
        b.inputs['Emission Color'].default_value = lin(color); b.inputs['Emission Strength'].default_value = emit
    mats[k] = m; return m

parts = {}      # group name -> objects
group = 'ext'
parent = Matrix()
def done(o, color, emit=0):
    o.data.materials.clear(); o.data.materials.append(color if not isinstance(color, str) else mat(color, emit))
    bpy.context.view_layer.update()
    o.matrix_world = parent @ o.matrix_world
    parts.setdefault(group, []).append(o); return o
def place(loc=(0,0,0), rot=(0,0,0)):
    return Matrix.Translation(loc) @ Matrix.Rotation(rot[2],4,'Z') @ Matrix.Rotation(rot[1],4,'Y') @ Matrix.Rotation(rot[0],4,'X')

def mesh_of(o):
    dg = bpy.context.evaluated_depsgraph_get()
    m = bpy.data.meshes.new_from_object(o.evaluated_get(dg))
    n = bpy.data.objects.new('p', m); scene.collection.objects.link(n); n.matrix_world = o.matrix_world.copy()
    bpy.data.objects.remove(o); 
    for p in m.polygons: p.use_smooth = True
    return n
def box(size, loc, color, r=.05, rot=(0,0,0), seg=3, emit=0):
    bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.object
    o.data.transform(Matrix.Diagonal((*size, 1)))
    b = o.modifiers.new('b', 'BEVEL'); b.width = min(r, min(size) * .499); b.segments = seg; b.limit_method = 'NONE'
    o.matrix_world = place(loc, rot); return done(mesh_of(o), color, emit)
def ball(r, loc, color, scale=(1,1,1), seg=20, emit=0, rot=(0,0,0)):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, segments=seg, ring_count=seg*2//3); o = bpy.context.object
    o.data.transform(Matrix.Diagonal((*scale, 1))); o.matrix_world = place(loc, rot); return done(mesh_of(o), color, emit)
def lathe(profile, loc, color, rot=(0,0,0), seg=30, emit=0):  # [(radius, height)], rounded by the points given
    vs, fs = [], []
    for r, z in profile:
        for i in range(seg): a = i / seg * 2 * pi; vs.append((max(r, .0004) * cos(a), max(r, .0004) * sin(a), z))
    for j in range(len(profile) - 1):
        for i in range(seg): fs.append((j*seg+i, j*seg+(i+1)%seg, (j+1)*seg+(i+1)%seg, (j+1)*seg+i))
    m = bpy.data.meshes.new('l'); m.from_pydata(vs, [], fs); m.validate()
    o = bpy.data.objects.new('l', m); scene.collection.objects.link(o)
    for p in m.polygons: p.use_smooth = True
    o.matrix_world = place(loc, rot); return done(o, color, emit)
def puck(r, h, loc, color, b=.03, r2=None, rot=(0,0,0), seg=30, emit=0):  # cylinder with soft rims, base at loc
    r2 = r if r2 is None else r2; b = min(b, h * .49, r * .9, max(r2, .001) * .9)
    arc = [i / 5 * pi / 2 for i in range(6)]
    p = [(0, 0)] + [(r - b + b * sin(a), b - b * cos(a)) for a in arc] + [(r2 - b + b * cos(a), h - b + b * sin(a)) for a in arc] + [(0, h)]
    return lathe(p, loc, color, rot, seg, emit)
def tube(points, r, color, emit=0, res=3):
    c = bpy.data.curves.new('t', 'CURVE'); c.dimensions = '3D'; c.bevel_depth = r; c.bevel_resolution = res; c.use_fill_caps = True; c.resolution_u = 6
    s = c.splines.new('BEZIER'); s.bezier_points.add(len(points) - 1)
    for bp, p in zip(s.bezier_points, points): bp.co = p; bp.handle_left_type = bp.handle_right_type = 'AUTO'
    o = bpy.data.objects.new('t', c); scene.collection.objects.link(o); return done(mesh_of(o), color, emit)
def soften(pts, r, n=8):  # round a polygon's corners
    out = []
    for i, p in enumerate(pts):
        a, b, q = Vector(pts[i-1]), Vector(p), Vector(pts[(i+1) % len(pts)])
        u, w = (a-b).normalized(), (q-b).normalized(); half = u.angle(w) / 2; t = min(r / math.tan(half), (a-b).length*.49, (q-b).length*.49)
        s, e = b + u*t, b + w*t
        out += [tuple((1-k)**2*s + 2*k*(1-k)*b + k*k*e) for k in [j/n for j in range(n+1)]]
    return out
def rect(w, h, r, cx=0, cz=0): return soften([(cx-w/2,cz-h/2),(cx+w/2,cz-h/2),(cx+w/2,cz+h/2),(cx-w/2,cz+h/2)], r)
def circle(r, cx=0, cz=0, n=48): return [(cx + r*cos(i/n*2*pi), cz + r*sin(i/n*2*pi)) for i in range(n)]
def slab(outlines, y0, y1, color, bevel=.03, loc=(0,0,0), rot=(0,0,0), emit=0):  # outline in x,z pushed along y, holes allowed
    c = bpy.data.curves.new('s', 'CURVE'); c.dimensions = '2D'; c.fill_mode = 'BOTH'
    c.extrude = (y1 - y0) / 2 - bevel; c.bevel_depth = bevel; c.bevel_resolution = 4; c.offset = -bevel
    for pts in outlines:
        s = c.splines.new('POLY'); s.points.add(len(pts) - 1); s.use_cyclic_u = True
        for sp, p in zip(s.points, pts): sp.co = (p[0], p[1], 0, 1)
    o = bpy.data.objects.new('s', c); scene.collection.objects.link(o)
    o.matrix_world = place(loc, rot) @ Matrix.Translation((0, (y0+y1)/2, 0)) @ Matrix.Rotation(pi/2, 4, 'X')
    m = mesh_of(o)
    for p in m.data.polygons: p.use_smooth = True
    e = m.modifiers.new('n', 'WEIGHTED_NORMAL'); e.keep_sharp = False
    return done(mesh_of(m), color, emit)
def heart(s): 
    return [(s*.062*16*sin(t)**3, s*.062*(13*cos(t)-5*cos(2*t)-2*cos(3*t)-cos(4*t))) for t in [(i+.5)/24*2*pi for i in range(24)]]

# ---------- the shell ----------
RW, RH, D = 1.5, 1.25, 1.2
rooms = {'projects': (-.83, 1.61, BLUE), 'story': (.83, 1.61, '#ffd9d0'), 'coverage': (-.83, .2, YELLOW), 'follow': (.83, .2, GREEN)}
EAVE, PEAK, SIDE = 3.02, 4.42, 1.76
holes = [rect(RW, RH, .2, x, z + RH/2) for x, z, _ in rooms.values()] + [circle(.37, 0, 3.52)]
slab([soften([(-SIDE,0),(SIDE,0),(SIDE,EAVE),(0,PEAK),(-SIDE,EAVE)], .16)] + holes, -D/2, D/2, CREAM, .055)
box((SIDE*2-.1, .1, 3.0), (0, D/2, 1.52), CREAM, .04)
slab([circle(.47, 0, 3.52), circle(.36, 0, 3.52)], -D/2-.07, -D/2+.1, INK, .045)
av = bpy.data.materials.new('avatar'); av.use_nodes = True; nt = av.node_tree; tx = nt.nodes.new('ShaderNodeTexImage'); tx.image = bpy.data.images.load(__file__.replace('house.py', 'avatar.png'))
tc = nt.nodes.new('ShaderNodeTexCoord'); mp = nt.nodes.new('ShaderNodeMapping'); mp.inputs['Location'].default_value = (.5, .46, 0); mp.inputs['Scale'].default_value = (1.28, 1.28, 1)
sw = nt.nodes.new('ShaderNodeUVMap'); sw.uv_map = 'art'
nt.links.new(sw.outputs[0], tx.inputs[0]); nt.links.new(tx.outputs[0], nt.nodes['Principled BSDF'].inputs['Base Color']); nt.nodes['Principled BSDF'].inputs['Roughness'].default_value = .5
d = slab([circle(.4, 0, 3.52)], -D/2+.1, -D/2+.18, av, .01)
uv = d.data.uv_layers.new(name='art')
for l in d.data.loops: p = d.matrix_world @ d.data.vertices[l.vertex_index].co; uv.data[l.index].uv = (.5 + p.x*1.3, .47 + (p.z-3.52)*1.3)

# roof: two pillowy sides of overlapping tiles
ang = math.atan2(PEAK-EAVE, SIDE); L = math.hypot(PEAK-EAVE, SIDE) + .34
for s in (-1, 1):
    parent = Matrix.Translation((0, 0, PEAK+.06)) @ Matrix.Rotation(s*ang, 4, 'Y')
    box((L, D+.42, .17), (s*L/2, 0, 0), '#ff5a48', .08, seg=6)
    n, k = 5, 6
    for i in range(k):
        for j in range(n + i % 2):
            y = (j - (n-1+i%2)/2) * (D+.36)/n
            if abs(y) > (D+.42)/2: continue
            box((.52, (D+.36)/n-.015, .1), (s*(.24+i*(L-.42)/(k-1)), y, .1), '#ff6d5a' if (i+j)%2 else '#ff7f6c', .05, rot=(0, s*.13, 0))
parent = Matrix()
tube([(0,-D/2-.2,PEAK+.17),(0,0,PEAK+.17),(0,D/2+.2,PEAK+.17)], .1, '#ff5a48')
puck(.19, .8, (1.02, .12, 3.72), CREAM, .04); puck(.25, .14, (1.02, .12, 4.48), '#ff5a48', .06)

# island, path, planting
lathe([(0,-.34),(1.5,-.33),(2.3,-.26),(2.52,-.16),(2.56,-.1),(2.5,-.03),(2.38,0),(1.2,.012),(0,.012)], (0,0,0), '#a6e6b8', seg=72)
for i, (x, y, r) in enumerate([(-.1,-.95,.24),(.12,-1.38,.21),(-.12,-1.78,.19),(.1,-2.12,.16)]): puck(r, .06, (x,y,-.01), CREAM, .028, seg=28)
def bush(x, y, s, c='#4fc476'):
    for dx, dy, dz, r in [(0,0,.2,.26),(.23,.05,.13,.18),(-.21,.03,.14,.19),(.05,-.13,.1,.16)]: ball(r*s, (x+dx*s, y+dy*s, dz*s), c)
bush(-1.95, -.5, .95); bush(2.0, -.35, .8, '#6fd691'); bush(-1.35, -1.15, .55, '#6fd691')
puck(.07, .75, (2.22,.45,0), WOOD, .02, .05); ball(.42,(2.22,.45,1.02),'#4fc476',(1,1,1.1)); ball(.29,(2.45,.35,.8),'#5bcf83'); ball(.26,(2.02,.33,.86),'#5bcf83')
for x, y, c in [(-1.6,-1.3,'#ff8fb0'),(1.35,-1.15,'#ffd24a'),(1.62,-1.02,'#ff8fb0'),(-1.0,-1.45,'#ffffff'),(1.1,-1.5,'#ffffff')]:
    tube([(x,y,0),(x+.01,y,.1),(x,y,.2)], .014, '#3faa62', res=2)
    for a in range(5): ball(.042, (x+.055*cos(a*2*pi/5), y-.01, .23+.055*sin(a*2*pi/5)), c, (1,.6,1), 12)
    ball(.034, (x, y-.035, .23), YELLOW, seg=12)
group = 'smoke'
ball(.2, (1.02,.12,4.95), '#dfe4ff', seg=20)

# ---------- the rooms ----------
def room(name):
    global group, parent
    x, z, color = rooms[name]; parent = Matrix()
    group = name + '_room'
    slab([rect(RW+.05, RH+.05, .22, x, z+RH/2), rect(RW-.05, RH-.05, .18, x, z+RH/2)], -D/2+.09, D/2-.04, color, .012)
    slab([rect(RW+.02, RH+.02, .2, x, z+RH/2)], D/2-.12, D/2-.05, color, .01)
    slab([soften([(x-RW/2+.02,z+.02),(x+RW/2-.02,z+.02),(x+RW/2-.02,z+.075),(x-RW/2+.02,z+.075)], .02, 3)], -D/2+.1, D/2-.1, {'projects':'#6f6fff','story':WOOD,'coverage':'#ffc04d','follow':'#5cc97a'}[name], .012)
    group = name + '_main'; parent = Matrix.Translation((x, 0, z + .075))

room('projects')   # a desk, a chunky computer, app icons, a plant
puck(.56, .025, (0,-.12,0), '#8f8fff', .012)
box((1.0,.46,.07), (0,.12,.44), CREAM, .034)
for sx in (-1,1):
    for sy in (-1,1): puck(.035, .42, (sx*.42,.12+sy*.15,0), WOOD, .012, .045, seg=20)
box((.62,.12,.42), (-.02,.18,.77), CREAM, .058, seg=6); box((.52,.03,.32), (-.02,.118,.78), INK, .014)
for i, (w, c) in enumerate([(.3,'#ff7f6c'),(.2,'#ffd24a'),(.26,'#7fe0a0'),(.14,'#9fd8ff')]): box((w,.012,.028), (-.24+w/2,.1,.88-i*.062), c, .006, emit=.7)
puck(.05,.1,(-.02,.2,.47),CREAM,.01); puck(.15,.03,(-.02,.18,.475),CREAM,.014)
box((.42,.13,.03), (-.04,-.03,.49), '#ffffff', .014)
for i in range(3):
    for j in range(7): box((.044,.03,.018), (-.19+j*.05,-.065+i*.036,.508), '#dfe0ff', .007, seg=2)
ball(.034,(.25,-.03,.487),'#ffffff',(1,1.4,.6),16)
puck(.06,.11,(.38,.02,.475),RED,.02); tube([(.43,.02,.555),(.485,.02,.545),(.48,.02,.5),(.435,.02,.497)], .012, RED)
group = 'projects_apps'
for c, xx, zz in [('#ff6d5a',-.56,.86),('#ffd24a',-.56,.63),('#7fe0a0',.58,.86)]: slab([rect(.18,.18,.055)], .4, .475, c, .03, (xx,0,zz))
group = 'projects_plant'
puck(.1,.15,(-.57,-.1,0),'#ffffff',.025,.12)
for a in range(6): tube([(-.57,-.1,.13),(-.57+.09*cos(a*1.05),-.1+.09*sin(a*1.05),.3),(-.57+.17*cos(a*1.05),-.1+.13*sin(a*1.05),.36)], .024, '#4fc476')
group = 'projects_stool'
puck(.15,.06,(.16,-.32,.27),'#ff7f6c',.028); puck(.03,.27,(.16,-.32,0),WOOD,.01); puck(.12,.03,(.16,-.32,0),WOOD,.013)

room('story')      # an armchair, books, a graduation cap, a globe
puck(.6, .025, (0,-.12,0), '#ffb8ae', .012)
box((.5,.44,.2),(-.33,.1,.2),RED,.085,seg=6); box((.5,.17,.52),(-.33,.29,.42),RED,.083,seg=6)
for s in (-1,1): box((.15,.46,.34),(-.33+s*.29,.09,.26),'#f0503f',.074,seg=6)
box((.36,.36,.11),(-.33,.05,.335),'#ff7f6c',.053,seg=6)
for sx in (-1,1): puck(.03,.1,(-.33+sx*.24,-.06,0),WOOD,.01,seg=16)
group = 'story_books'
z = 0
for w, dd, h, c, r in [(.52,.4,.1,BLUE,.08),(.48,.38,.085,'#ffd24a',-.12),(.5,.38,.1,GREEN,.05),(.42,.34,.08,'#ff7f6c',-.2)]:
    box((w,dd,h),(.34,-.02,z+h/2),c,.03,(0,0,r)); box((w-.03,dd-.02,h-.036),(.355,-.034,z+h/2),'#ffffff',.008,(0,0,r)); z += h
puck(.13,.09,(.34,-.02,z),INK,.02,.15)
box((.44,.44,.035),(.34,-.02,z+.115),INK,.016,(.0,0,.55)); ball(.025,(.34,-.02,z+.138),'#ffd24a',seg=14)
tube([(.34,-.02,z+.142),(.25,-.12,z+.143),(.155,-.21,z+.13),(.15,-.215,z+.02)], .009, '#ffd24a', res=3); puck(.024,.07,(.15,-.215,z-.05),'#ffd24a',.008,.012,seg=14)
group = 'story_frames'
slab([rect(.22,.28,.03),rect(.16,.22,.02)], .42,.475, WOOD, .012, (-.55,0,.93)); slab([heart(.075)], .44,.475, RED, .012, (-.55,0,.94))
slab([rect(.24,.2,.03),rect(.18,.14,.02)], .42,.475, INK, .012, (.55,0,.93)); slab([rect(.19,.15,.02)], .455,.475, '#9fd8ff', .005, (.55,0,.93))

room('coverage')   # a stage, a microphone, curtains, lights
puck(.56,.09,(0,-.02,0),CREAM,.04,seg=56); puck(.47,.045,(0,-.02,.085),'#ff7f6c',.02,seg=56)
for s in (-1,1):
    for i in range(4): tube([(s*(.67-i*.075),.36,1.1),(s*(.68-i*.07),.36,.6),(s*(.7-i*.05),.36,.02)], .05, RED if i%2 else '#f0503f')
    tube([(s*.76,.29,.52),(s*.6,.27,.49),(s*.44,.3,.53)], .024, '#ffd24a')
for i in range(8): ball(.032, (-.42+i*.12, -.02-.5*math.sqrt(max(0,1-((-.42+i*.12)/.56)**2)), .045), '#fff6c9', seg=14, emit=1.2)
group = 'coverage_mic'
puck(.15,.035,(0,0,.13),INK,.016); tube([(0,0,.15),(0,0,.35),(0,0,.56)], .016, '#c9cad6')
parent = parent @ place((0,-.015,.58),(rad(28),0,0))
puck(.045,.24,(0,0,-.06),INK,.02,.066); puck(.078,.035,(0,0,.17),'#ffd24a',.012); ball(.105,(0,0,.27),'#d9dbe6')
for a in range(3): tube([(.108*cos(t)*cos(a*pi/3),.108*cos(t)*sin(a*pi/3),.27+.108*sin(t)) for t in [i/8*2*pi for i in range(9)]], .007, '#a9abba', res=2)
parent = Matrix.Translation((rooms['coverage'][0],0,rooms['coverage'][1]+.075))
for s in (-1,1):
    k = place((s*.47,-.36,1.0),(rad(-40),s*rad(24),0)); o = parent; parent = parent @ k
    puck(.055,.17,(0,0,-.14),INK,.02,.045); puck(.075,.05,(0,0,-.18),INK,.018); puck(.06,.012,(0,0,-.187),'#fff6c9',.005,emit=2.5); parent = o

room('follow')     # a mailbox full of love letters
puck(.6,.025,(0,-.1,0),'#8fe3a8',.012)
box((.1,.1,.46),(0,.02,.23),WOOD,.035)
o = parent; parent = parent @ place((0,0,.62),(0,0,rad(-32)))
slab([soften([(-.19,-.17),(.19,-.17),(.19,.05),(.13,.17),(0,.215),(-.13,.17),(-.19,.05)],.07,6)], -.3,.3,'#ffffff',.045)
slab([soften([(-.145,-.13),(.145,-.13),(.145,.05),(.1,.135),(0,.17),(-.1,.135),(-.145,.05)],.05,6)], -.315,-.28,'#2f8f4c',.01)
box((.24,.2,.15),(0,-.27,-.045),CREAM,.018,(rad(-6),0,.04)); slab([heart(.05)],-.395,-.37,RED,.01,(0,0,-.035))
box((.03,.05,.3),(.215,.06,.15),RED,.013); box((.03,.17,.1),(.215,.0,.26),RED,.014)
parent = o
def letter(x,y,z,r,s=1,c=CREAM):
    global parent; k = parent; parent = parent @ place((x,y,z),r)
    box((.26*s,.04,.18*s),(0,0,0),c,.018); tube([(-.115*s,-.022,.075*s),(0,-.03,-.01*s),(.115*s,-.022,.075*s)],.007,'#d8c9b4',res=2); slab([heart(.032*s)],-.036,-.018,RED,.007,(0,0,-.012)); parent = k
group = 'follow_letters'
letter(-.5,.12,.72,(0,.3,.3)); letter(.52,.1,.5,(0,-.35,-.25),.85,'#ffd6df')
group = 'follow_bushes'
for x,y,s,c in [(-.5,.05,.62,'#5bcf83'),(.5,.12,.5,'#7fdc9b')]: bush(x,y,s,c)
group = 'follow_chat'
slab([rect(.33,.22,.08)], .4,.475,'#ffffff',.034,(.5,0,.93)); ball(.034,(.42,.43,.775),'#ffffff',(1,.7,1)); ball(.02,(.375,.43,.725),'#ffffff',(1,.7,1))
for i in (-1,0,1): ball(.02,(.5+i*.07,.395,.925),INK,seg=12)
parent = Matrix()

# ---------- light ----------
w = bpy.data.worlds.new('w'); scene.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (1,.985,.97,1); w.node_tree.nodes['Background'].inputs[1].default_value = .6
def area(loc, at, size, power, color=(1,1,1)):
    l = bpy.data.lights.new('a','AREA'); l.size = size; l.energy = power; l.color = color; o = bpy.data.objects.new('a', l); scene.collection.objects.link(o)
    o.location = loc; o.rotation_euler = (Vector(at)-Vector(loc)).to_track_quat('-Z','Y').to_euler()
area((3.4,-5.6,6.4),(0,0,1.8),2.6,300,(1,.93,.84)); area((-4.5,-6,3),(0,0,1.6),4,130,(.9,.93,1)); area((0,-6.5,1.6),(0,0,1.6),4,80)
for n,(x,z,c) in rooms.items(): area((x,-.25,z+RH-.1),(x,.1,z),.7,5,(1,.95,.88))

joined = {}
for name, objs in parts.items():
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        if 'art' not in o.data.uv_layers: o.data.uv_layers.new(name='art')
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]; bpy.ops.object.join(); j = bpy.context.object; j.name = name
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True); joined[name] = j
print({k: len(o.data.loop_triangles) or sum(len(p.vertices)-2 for p in o.data.polygons) for k, o in joined.items()})

scene.render.engine = 'CYCLES'; scene.cycles.device = 'CPU'; scene.view_settings.view_transform = 'Standard'
scene.cycles.max_bounces = 6
if MODE == 'preview':
    cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); scene.collection.objects.link(cam); scene.camera = cam
    scene.cycles.samples = 40; scene.cycles.use_denoising = True; scene.render.film_transparent = False
    for tag, loc, at, lens, res in [('all',(-3.6,-13,4.2),(0,0,2.05),62,(1000,1000)),('p',(-1.3,-3.2,2.5),(-.83,0,2.25),50,(620,520)),('s',(.4,-3.2,2.5),(.83,0,2.25),50,(620,520)),('c',(-1.2,-3.2,1.1),(-.83,0,.85),50,(620,520)),('f',(.4,-3.2,1.1),(.83,0,.85),50,(620,520))]:
        cam.location = loc; cam.data.lens = lens; cam.rotation_euler = (Vector(at)-Vector(loc)).to_track_quat('-Z','Y').to_euler()
        scene.render.resolution_x, scene.render.resolution_y = res; scene.render.filepath = __file__.replace('house.py', f'r_{tag}.png'); bpy.ops.render.render(write_still=True)
else:
    exec(open(__file__.replace('house.py', 'bake.py')).read())
