# Run by house.py: paints the light of each room into a picture and exports the shapes.
import os, time
here = os.path.dirname(__file__); names = sys.argv[2].split(',') if len(sys.argv) > 2 else ['ext','projects','story','coverage','follow']
T0 = time.time(); SPP = int(os.environ.get('SPP', 160))
for n in names:
    objs = [o for k, o in joined.items() if k == n or k.startswith(n + '_') or (n == 'ext' and k == 'smoke')]
    size = 2048 if n == 'ext' else 1024
    img = bpy.data.images.new('bake_' + n, size, size, float_buffer=False); img.colorspace_settings.name = 'sRGB'
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True); u = o.data.uv_layers.new(name='bake'); o.data.uv_layers.active = u
        for m in o.data.materials:
            nd = m.node_tree.nodes.get('bake') or m.node_tree.nodes.new('ShaderNodeTexImage'); nd.name = 'bake'; nd.image = img; m.node_tree.nodes.active = nd
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=rad(66), island_margin=0); bpy.ops.object.mode_set(mode='OBJECT')
    # the small things people look at closely get more of the picture than flat walls do
    for o in objs:
        k = .5 if o.name.endswith('_room') else 1.6
        if n == 'ext': k = 1
        for l in o.data.uv_layers['bake'].data: l.uv = l.uv * k
    bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.pack_islands(rotate=True, scale=True, margin_method='FRACTION', margin=.002 if n == 'ext' else .004, shape_method='CONVEX'); bpy.ops.object.mode_set(mode='OBJECT')
    scene.cycles.samples = SPP; scene.render.bake.margin = 0; t = time.time()
    # light only, without the view-dependent shine: the page adds that itself
    scene.render.bake.use_pass_glossy = False
    scene.cycles.use_adaptive_sampling = os.environ.get('AD') == '1'; scene.cycles.use_denoising = os.environ.get('DN') == '1'
    print('uv', round(time.time() - T0), flush=True); bpy.ops.object.bake(type='COMBINED', use_clear=True); print(n, 'baked in', round(time.time() - t))
    img.filepath_raw = f'{here}/b_{n}.png'; img.file_format = 'PNG'; img.save()
    out = bpy.data.materials.new('m_' + n); out.use_nodes = True; tn = out.node_tree.nodes.new('ShaderNodeTexImage'); tn.image = img
    out.node_tree.links.new(tn.outputs[0], out.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
    keep = [o for o in objs]
    for o in keep: o['swap'] = out.name
    for o in keep:  # export copies, so the originals still light the next bake
        c = o.copy(); c.data = o.data.copy(); c.name = o.name + '__x'; scene.collection.objects.link(c)
        c.data.materials.clear(); c.data.materials.append(out)
        for l in [l.name for l in c.data.uv_layers if l.name != 'bake']: c.data.uv_layers.remove(c.data.uv_layers[l])
        for p in c.data.polygons: p.material_index = 0
        c.hide_render = True
bpy.ops.object.select_all(action='DESELECT')
for o in scene.objects:
    if o.name.endswith('__x'): o.select_set(True)
bpy.ops.export_scene.gltf(filepath=f'{here}/g_{names[0]}.glb', use_selection=True, export_format='GLB', export_apply=True, export_yup=True, export_tangents=False)
