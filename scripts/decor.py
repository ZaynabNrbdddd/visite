# Fabrique le décor du site dans Blender : rideau, velours, et salle avec un cadre vide.
# Usage : blender -b --factory-startup --python scripts/decor.py -- rideau|velours|salle-haute|salle-large sortie.png largeur qualite
import bpy, sys, json
from math import sin, cos, pi, radians
from mathutils import noise, Vector
from bpy_extras.object_utils import world_to_camera_view

quoi, sortie, largeur, qualite = sys.argv[sys.argv.index('--') + 1:]
largeur, qualite = int(largeur), int(qualite)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def matiere(nom, couleur, rugosite=0.5, metal=0.0, **plus):
    m = bpy.data.materials.new(nom)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*couleur, 1)
    b.inputs['Roughness'].default_value = rugosite
    b.inputs['Metallic'].default_value = metal
    for k, v in plus.items():
        b.inputs[k.replace('_', ' ')].default_value = v
    return m, b


def grain(m, b, echelle, force, distance=0.002):
    n, l = m.node_tree.nodes, m.node_tree.links
    bruit, relief = n.new('ShaderNodeTexNoise'), n.new('ShaderNodeBump')
    coord = n.new('ShaderNodeTexCoord')
    bruit.inputs['Scale'].default_value = echelle
    bruit.inputs['Detail'].default_value = 6
    relief.inputs['Strength'].default_value = force
    relief.inputs['Distance'].default_value = distance
    l.new(coord.outputs['Object'], bruit.inputs['Vector'])
    l.new(bruit.outputs['Fac'] if 'Fac' in bruit.outputs else bruit.outputs[0], relief.inputs['Height'])
    l.new(relief.outputs['Normal'], b.inputs['Normal'])


def velours(nom='velours', couleur=(0.075, 0.004, 0.008), eclat=0.75):
    m, b = matiere(nom, couleur, 0.85, Sheen_Weight=eclat, Sheen_Roughness=0.32, Sheen_Tint=(0.75, 0.09, 0.1, 1), Specular_IOR_Level=0.15)
    grain(m, b, 420, 0.25)
    return m


def objet(nom, sommets, faces, m, lisse=True):
    me = bpy.data.meshes.new(nom)
    me.from_pydata(sommets, [], faces)
    me.validate()
    o = bpy.data.objects.new(nom, me)
    scene.collection.objects.link(o)
    me.materials.append(m)
    if lisse:
        me.polygons.foreach_set('use_smooth', [True] * len(me.polygons))
    return o


def nappe(nom, nx, ny, f, m):
    s = [f(i / (nx - 1), j / (ny - 1)) for j in range(ny) for i in range(nx)]
    return objet(nom, s, [(j * nx + i, j * nx + i + 1, (j + 1) * nx + i + 1, (j + 1) * nx + i) for j in range(ny - 1) for i in range(nx - 1)], m)


def bloc(nom, centre, taille, m, arrondi=0.004):
    bpy.ops.mesh.primitive_cube_add(size=1, location=centre)
    o = bpy.context.object
    o.name, o.scale = nom, taille
    bpy.ops.object.transform_apply(scale=True)
    o.data.materials.append(m)
    if arrondi:
        a = o.modifiers.new('a', 'BEVEL')
        a.width, a.segments = arrondi, 4
        o.modifiers.new('n', 'WEIGHTED_NORMAL')
    return o


def tourner(nom, profil, ou, m, n=96):
    s = [(ou[0] + r * cos(2 * pi * k / n), ou[1] + r * sin(2 * pi * k / n), ou[2] + z) for r, z in profil for k in range(n)]
    f = [(i * n + k, i * n + (k + 1) % n, (i + 1) * n + (k + 1) % n, (i + 1) * n + k) for i in range(len(profil) - 1) for k in range(n)]
    return objet(nom, s, f, m)


def lampe(nom, ou, vers, force, taille, couleur, forme='RECTANGLE', taille_y=None, etalement=180):
    d = bpy.data.lights.new(nom, 'AREA')
    d.energy, d.size, d.color, d.shape, d.spread = force, taille, couleur, forme, radians(etalement)
    d.size_y = taille_y or taille
    o = bpy.data.objects.new(nom, d)
    o.location = ou
    o.rotation_euler = (Vector(vers) - Vector(ou)).to_track_quat('-Z', 'Y').to_euler()
    scene.collection.objects.link(o)


def moulure(nom, cx, cz, l, h, profil, m):
    """Profil (écart vers l'extérieur, avancée) suivi autour d'un rectangle du mur, avec de vrais angles d'onglet."""
    coins = [(-1, -1), (1, -1), (1, 1), (-1, 1)]
    s = [(cx + a * (l / 2 + e), -p, cz + b * (h / 2 + e)) for e, p in profil for a, b in coins]
    f = [(i * 4 + k, (i + 1) * 4 + k, (i + 1) * 4 + (k + 1) % 4, i * 4 + (k + 1) % 4) for i in range(len(profil) - 1) for k in range(4)]
    o = objet(nom, s, f, m, False)
    return o


def camera(ou, vers, focale, ratio):
    d = bpy.data.cameras.new('cam')
    d.lens, d.sensor_fit, d.sensor_height = focale, 'VERTICAL', 24
    o = bpy.data.objects.new('cam', d)
    o.location = ou
    o.rotation_euler = (Vector(vers) - Vector(ou)).to_track_quat('-Z', 'Y').to_euler()
    scene.collection.objects.link(o)
    scene.camera = o
    scene.render.resolution_x = largeur
    scene.render.resolution_y = round(largeur / ratio)
    return o


monde = bpy.data.worlds.new('m')
scene.world = monde
monde.use_nodes = True
fond = next(n for n in monde.node_tree.nodes if n.type == 'BACKGROUND')
fond.inputs[0].default_value = (0.05, 0.02, 0.02, 1)
fond.inputs[1].default_value = 0.25

if quoi == 'rideau':
    def pli(u, v):
        x, z = (u - 0.5) * 2.4, (v - 0.5) * 3.2
        t = x * 2 * pi * 4.2 + 4.2 * noise.noise(Vector((x * 1.5, z * 0.22, 1)))
        y = (0.07 + 0.04 * noise.noise(Vector((x * 2.3, z * 0.3, 8)))) * sin(t) + 0.03 * sin(2 * t + 1 + z * 0.35) + 0.02 * noise.noise(Vector((x * 5, z * 0.7, 4)))
        return (x + 0.022 * sin(2 * t), y * (0.92 + 0.12 * (0.5 - v)), z)
    nappe('rideau', 900, 220, pli, velours(eclat=0.9))
    lampe('cle', (-2.6, -2.6, 2.4), (0, 0, 0.2), 560, 2, (1, 0.88, 0.8))
    lampe('contre', (2.6, -3, -0.2), (0, 0, 0), 170, 2, (1, 0.7, 0.62))
    camera((0, -6, 0), (0, 0, 0), 52, 0.72)
elif quoi == 'velours':
    def drap(u, v):
        x, y = (u - 0.5) * 3.2, (v - 0.5) * 3.2
        p = Vector((x * 0.55 + 0.4 * noise.noise(Vector((x, y, 3))), y * 1.1, 0))
        crete = 1 - abs(noise.noise(p + Vector((7, 2, 0))))
        return (x, y, 0.1 * crete ** 4 + 0.05 * noise.noise(Vector((x * 1.6, y * 1.6, 9))))
    nappe('drap', 700, 700, drap, velours(couleur=(0.06, 0.003, 0.006), eclat=0.55))
    lampe('cle', (-2.6, 2.2, 3.6), (0, 0, 0), 520, 3, (1, 0.85, 0.76))
    camera((0, 0, 6), (0, 0, 0), 55, 1)
else:
    haute = quoi == 'salle-haute'
    cx, cz, cote = (0, 1.86, 0.98) if haute else (1.12, 1.66, 1.12)
    L, H = cote, cote * 529 / 547
    argent, b = matiere('argent', (0.72, 0.7, 0.67), 0.16, 1)
    grain(argent, b, 60, 0.03)
    laque, _ = matiere('laque', (0.012, 0.004, 0.005), 0.22, Coat_Weight=0.6)
    mur, b = matiere('mur', (0.085, 0.0045, 0.0075), 0.7, Specular_IOR_Level=0.2)
    grain(mur, b, 260, 0.35)
    boiserie, _ = matiere('boiserie', (0.075, 0.004, 0.007), 0.4, Specular_IOR_Level=0.35)
    sol, b = matiere('sol', (0.018, 0.008, 0.008), 0.13, Specular_IOR_Level=0.6)
    grain(sol, b, 5, 0.03)
    bloc('mur', (0, 0.05, 2.5), (14, 0.1, 6), mur, 0)
    bloc('sol', (0, -5, -0.05), (14, 10.2, 0.1), sol, 0)
    bloc('plinthe', (0, -0.02, 0.11), (14, 0.04, 0.22), boiserie, 0.01)
    bloc('plinthe2', (0, -0.028, 0.235), (14, 0.056, 0.03), boiserie, 0.012)
    filet = [(0, 0), (0, 0.016), (0.012, 0.026), (0.024, 0.018), (0.034, 0.03), (0.05, 0.03), (0.06, 0.012), (0.07, 0)]
    if haute:
        moulure('panneau', 0, 1.9, 1.62, 2.9, filet, boiserie)
    else:
        for x, l in ((-1.3, 2.5), (1.12, 1.9), (3.4, 2.1), (-3.9, 2.3)):
            moulure('panneau', x, 1.75, l, 2.6, filet, boiserie)
    # Le cadre : laque noire, filet d'argent. La toile reste vide : la photo, chiffrée, est posée par le navigateur.
    moulure('cadre', cx, cz, L, H, [(0, 0.03), (0, 0.045), (0.006, 0.048), (0.014, 0.046)], argent)
    moulure('cadre2', cx, cz, L, H, [(0.014, 0.044), (0.03, 0.05), (0.052, 0.078), (0.07, 0.084), (0.082, 0.078), (0.09, 0.05), (0.09, 0)], laque)
    toile, _ = matiere('toile', (0.2, 0.12, 0.1), 0.8)
    bloc('toile', (cx, -0.015, cz), (L, 0.03, H), toile, 0)
    # L'applique au-dessus du cadre
    haut = cz + H / 2 + 0.09
    bpy.ops.mesh.primitive_cylinder_add(radius=0.022, depth=0.52, location=(cx, -0.27, haut + 0.13), rotation=(0, pi / 2, 0), vertices=48)
    bpy.context.object.data.materials.append(argent)
    bpy.context.object.modifiers.new('b', 'BEVEL').width = 0.006
    c = bpy.data.curves.new('bras', 'CURVE')
    c.dimensions, c.bevel_depth, c.bevel_resolution = '3D', 0.007, 6
    s = c.splines.new('BEZIER')
    s.bezier_points.add(1)
    for p, co, g, d in zip(s.bezier_points, [(cx, 0, haut + 0.03), (cx, -0.27, haut + 0.13)], [(cx, 0.1, haut), (cx, -0.18, haut + 0.2)], [(cx, -0.12, haut + 0.04), (cx, -0.3, haut + 0.1)]):
        p.co, p.handle_left, p.handle_right = co, g, d
    o = bpy.data.objects.new('bras', c)
    scene.collection.objects.link(o)
    c.materials.append(argent)
    lampe('applique', (cx, -0.3, haut + 0.1), (cx, 0, cz - 0.1), 6, 0.46, (1, 0.83, 0.64), taille_y=0.03, etalement=150)
    # Les poteaux d'argent et leur cordon de velours
    profil = [(0, 0), (0.165, 0), (0.17, 0.008), (0.165, 0.02), (0.12, 0.034), (0.05, 0.05), (0.028, 0.075), (0.024, 0.1), (0.024, 0.8), (0.036, 0.81), (0.038, 0.835), (0.036, 0.86), (0.024, 0.87), (0.02, 0.89), (0.03, 0.9)] + [(0.042 * sin(a * pi / 14), 0.936 - 0.042 * cos(a * pi / 14)) for a in range(4, 15)]
    poteaux = (-0.58, 0.58) if haute else (-1.35, 0.12, 2.12, 3.6)
    py = -1.05
    for x in poteaux:
        tourner('poteau', profil, (x, py, 0), argent)
    corde = velours('corde', (0.11, 0.004, 0.01), 1)
    ext = [(poteaux[0] - 1.47, poteaux[0])] + list(zip(poteaux, poteaux[1:])) + [(poteaux[-1], poteaux[-1] + 1.44)]
    for a, z in ext:
        c = bpy.data.curves.new('corde', 'CURVE')
        c.dimensions, c.bevel_depth, c.bevel_resolution = '3D', 0.021, 10
        s = c.splines.new('POLY')
        n = 60
        s.points.add(n)
        for i, p in enumerate(s.points):
            t = i / n
            p.co = (a + 0.045 + (z - a - 0.09) * t, py, 0.825 - 0.3 * (1 - (2 * t - 1) ** 2) ** 0.9, 1)
        s.use_smooth = True
        o = bpy.data.objects.new('corde', c)
        scene.collection.objects.link(o)
        c.materials.append(corde)
        for x, sens in ((a, 1), (z, -1)):
            bpy.ops.mesh.primitive_uv_sphere_add(radius=0.03, location=(x + sens * 0.055, py, 0.818), segments=32, ring_count=16)
            bpy.context.object.scale = (1.25, 1, 1)
            bpy.context.object.data.materials.append(argent)
            bpy.ops.object.shade_smooth()
    lampe('plafond', (cx - 0.6, -2.6, 4.4), (cx, 0, cz), 46 if haute else 60, 0.5, (1, 0.87, 0.74), etalement=48)
    lampe('gauche', (-3.4, -3.2, 3.2), (-0.4, -0.6, 0.6), 60, 1.4, (1, 0.8, 0.7))
    lampe('reflet', (2.6, -3.6, 1.4), (0.2, -1, 0.6), 12, 0.9, (1, 0.9, 0.85))
    if haute:
        cam = camera((0, -5.4, 1.5), (0, 0, 1.72), 36, 390 / 844)
    else:
        cam = camera((0.1, -5.6, 1.45), (0.1, 0, 1.5), 42, 1.6)
    bpy.context.view_layer.update()
    coins = [world_to_camera_view(scene, cam, Vector((cx + a * L / 2, -0.03, cz + b * H / 2))) for a, b in ((-1, 1), (1, 1), (1, -1), (-1, -1))]
    print('TOILE', quoi, json.dumps([[round(c.x, 5), round(1 - c.y, 5)] for c in coins]))

r = scene.render
r.engine = 'CYCLES'
scene.cycles.samples = qualite
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 6
scene.view_settings.look = 'AgX - Medium High Contrast'
r.threads_mode, r.threads = 'FIXED', 5
r.image_settings.file_format = 'PNG'
r.filepath = sortie
bpy.ops.render.render(write_still=True)
print('FINI', quoi)
