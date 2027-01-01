"""Renders the page's own pictures: gems, statues, eggs, orbs, talismans, rings, books and the stone frames.
Nothing in here is the game's art.   blender -b -P scripts/art.py -- <out folder> [name ...]"""
import math
import random
import sys

import bpy
from mathutils import Vector, noise

OUT, *ONLY = sys.argv[sys.argv.index("--") + 1 :]


def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    s.cycles.samples = 96
    s.cycles.use_denoising = True
    s.cycles.max_bounces = 10
    s.render.film_transparent = True
    s.view_settings.view_transform = "Standard"
    s.render.image_settings.file_format = "WEBP"
    s.render.image_settings.quality = 88
    s.render.image_settings.color_mode = "RGBA"
    w = bpy.data.worlds.new("w")
    s.world = w
    w.use_nodes = True
    nt = w.node_tree
    nt.nodes.clear()
    # a made-up evening sky, only seen in reflections
    co, sep = nt.nodes.new("ShaderNodeTexCoord"), nt.nodes.new("ShaderNodeSeparateXYZ")
    ramp, bg, out = nt.nodes.new("ShaderNodeValToRGB"), nt.nodes.new("ShaderNodeBackground"), nt.nodes.new("ShaderNodeOutputWorld")
    add = nt.nodes.new("ShaderNodeMapRange")
    add.inputs[1].default_value, add.inputs[2].default_value = -1, 1
    nt.links.new(co.outputs["Generated"], sep.inputs[0])
    nt.links.new(sep.outputs[2], add.inputs[0])
    nt.links.new(add.outputs[0], ramp.inputs[0])
    nt.links.new(ramp.outputs[0], bg.inputs[0])
    nt.links.new(bg.outputs[0], out.inputs[0])
    e = ramp.color_ramp.elements
    e[0].position, e[0].color = 0.25, (0.05, 0.02, 0.09, 1)
    e[1].position, e[1].color = 1, (0.55, 0.45, 0.75, 1)
    for at, c in ((0.48, (0.3, 0.1, 0.25, 1)), (0.56, (1.0, 0.5, 0.2, 1)), (0.68, (0.95, 0.6, 0.55, 1))):
        e.new(at).color = c
    bg.inputs[1].default_value = 0.75


def light(at, size, power, colour):
    d = bpy.data.lights.new("l", "AREA")
    d.size, d.energy, d.color = size, power, colour
    o = bpy.data.objects.new("l", d)
    bpy.context.collection.objects.link(o)
    o.location = at
    o.rotation_euler = (Vector((0, 0, 0)) - Vector(at)).to_track_quat("-Z", "Y").to_euler()


def shoot(name, width, height, span, eye=(0, -10, 1.6), look=(0, 0, 0), persp=True):
    light((-4, -5, 7), 2.5, 900, (1, 0.88, 0.68))
    light((5, -3, 2), 3, 220, (0.75, 0.55, 1))
    light((1.5, 5, 4), 2, 500, (1, 0.7, 0.4))
    c = bpy.data.cameras.new("c")
    o = bpy.data.objects.new("c", c)
    bpy.context.collection.objects.link(o)
    o.location = eye
    o.rotation_euler = (Vector(look) - Vector(eye)).to_track_quat("-Z", "Y").to_euler()
    c.sensor_fit = "HORIZONTAL"
    if persp:
        far = (Vector(look) - Vector(eye)).length
        c.angle = 2 * math.atan(span / 2 / far)
    else:
        c.type, c.ortho_scale = "ORTHO", span
        c.sensor_fit = "HORIZONTAL"
    s = bpy.context.scene
    s.camera = o
    s.render.resolution_x, s.render.resolution_y = width, height
    s.render.filepath = f"{OUT}/{name}.webp"
    bpy.ops.render.render(write_still=True)


def principled(name, colour, **more):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (*colour, 1)
    for k, v in more.items():
        b.inputs[k.replace("_", " ")].default_value = v
    return m, m.node_tree, b


def gold(bumps=14.0, depth=0.06):
    m, nt, b = principled("gold", (1.0, 0.68, 0.2), Metallic=1.0, Roughness=0.3)
    n, bump = nt.nodes.new("ShaderNodeTexNoise"), nt.nodes.new("ShaderNodeBump")
    n.inputs["Scale"].default_value = bumps
    bump.inputs["Strength"].default_value = depth * 4
    bump.inputs["Distance"].default_value = 0.03
    nt.links.new(n.outputs[0], bump.inputs["Height"])
    nt.links.new(bump.outputs[0], b.inputs["Normal"])
    # dark in the folds, as on an old statue
    ao, mix = nt.nodes.new("ShaderNodeAmbientOcclusion"), nt.nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    ao.inputs["Distance"].default_value = 0.35
    mix.inputs[6].default_value = (0.5, 0.16, 0.03, 1)
    mix.inputs[7].default_value = (1.0, 0.7, 0.22, 1)
    nt.links.new(ao.outputs["AO"], mix.inputs[0])
    nt.links.new(mix.outputs[2], b.inputs["Base Color"])
    return m


def stone(colour=(0.55, 0.3, 0.16), dark=(0.2, 0.08, 0.1)):
    m, nt, b = principled("stone", colour, Roughness=0.85)
    n, ramp, bump, small = (nt.nodes.new(k) for k in ("ShaderNodeTexNoise", "ShaderNodeValToRGB", "ShaderNodeBump", "ShaderNodeTexNoise"))
    n.inputs["Scale"].default_value, n.inputs["Detail"].default_value = 2.2, 8
    small.inputs["Scale"].default_value, small.inputs["Detail"].default_value = 11, 10
    e = ramp.color_ramp.elements
    e[0].position, e[0].color, e[1].position, e[1].color = 0.3, (*dark, 1), 0.68, (*colour, 1)
    bump.inputs["Strength"].default_value, bump.inputs["Distance"].default_value = 0.7, 0.06
    nt.links.new(n.outputs[0], ramp.inputs[0])
    nt.links.new(ramp.outputs[0], b.inputs["Base Color"])
    nt.links.new(small.outputs[0], bump.inputs["Height"])
    nt.links.new(bump.outputs[0], b.inputs["Normal"])
    return m


def mesh(name, verts, faces, mat, smooth=False):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.update()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    o.data.materials.append(mat)
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
    return o


def mod(o, kind, **k):
    m = o.modifiers.new(kind, kind)
    for a, v in k.items():
        setattr(m, a, v)
    return m


# ------------------------------------------------------------------ gems
def gem(colour, at=(0, 0, 0), turn=0.3, tilt=0.0, size=1.0, n=8):
    ring = lambda r, z, off=0.0: [(r * math.cos(2 * math.pi * (i + off) / n), r * math.sin(2 * math.pi * (i + off) / n), z) for i in range(n)]
    v = ring(0.55, 0.46, 0.5) + ring(0.86, 0.3) + ring(1.0, 0.1, 0.5) + ring(0.98, 0.0, 0.5) + ring(0.58, -0.55) + [(0, 0, -1.1)]
    f = [tuple(range(n))]
    for i in range(n):
        j = (i + 1) % n
        f += [(i, n + j, j), (i, n + i, n + j)]
        f += [(n + i, 2 * n + i, n + j), (n + j, 2 * n + i, 2 * n + j)]
        f += [(2 * n + i, 3 * n + i, 3 * n + j, 2 * n + j)]
        f += [(3 * n + i, 4 * n + j, 3 * n + j), (3 * n + i, 4 * n + i, 4 * n + j)]
        f += [(4 * n + i, 5 * n, 4 * n + j)]
    m, nt, b = principled("gem", colour, Roughness=0.03, IOR=1.9)
    b.inputs["Transmission Weight"].default_value = 0.2
    b.inputs["Emission Color"].default_value = (*colour, 1)
    b.inputs["Emission Strength"].default_value = 0.1
    b.inputs["Coat Weight"].default_value = 1
    o = mesh("gem", v, f, m)
    me = o.data
    import bmesh

    bm = bmesh.new()
    bm.from_mesh(me)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(me)
    mod(o, "BEVEL", width=0.018, segments=2)
    o.scale = (size,) * 3
    o.location, o.rotation_euler = at, (tilt, 0, turn)
    return o


COLOURS = {
    "red": (0.95, 0.02, 0.05), "green": (0.02, 0.72, 0.14), "blue": (0.03, 0.2, 1.0), "yellow": (1.0, 0.6, 0.02),
    "purple": (0.55, 0.05, 0.95),
}  # fmt: skip


def gems():
    for name in ("red", "green", "purple"):
        c = COLOURS[name]
        if ONLY and f"gem-{name}" not in ONLY and "gems" not in ONLY:
            continue
        clear()
        gem(c, tilt=0.22)
        shoot(f"gem-{name}", 192, 192, 2.35, eye=(0, -9, 2.2), look=(0, 0, -0.28))


def heap():
    """What lies at the foot of the big number."""
    clear()
    c = COLOURS
    row = [("purple", -3.3, 0.5, 0.95), ("green", -2.15, -0.1, 0.95), ("red", -1.15, 0.9, 0.9), ("yellow", 0.1, -0.2, 1.35), ("blue", 0.95, 1.4, 0.75),
           ("red", 1.75, 0.0, 1.0), ("green", 2.35, 1.1, 0.8), ("blue", 3.3, 0.3, 1.0), ("yellow", -2.75, 1.5, 0.6), ("purple", 0.0, 1.9, 0.62), ("red", 3.1, 1.7, 0.5)]  # fmt: skip
    for i, (k, x, near, size) in enumerate(row):
        gem(c[k], (x, -near * 1.2, size * 0.62 - 0.25 * near), turn=i * 1.1, tilt=0.35 * math.sin(i * 2.1), size=size)
    shoot("gem-heap", 640, 240, 9.0, eye=(0, -14, 3.2), look=(0, 0, 0.42))


# ------------------------------------------------------------------ the statue of a dragon
def limb(points, mat, name="limb", levels=2):
    """A body from balls on a line: (x, y, z, radius)."""
    me = bpy.data.meshes.new(name)
    me.from_pydata([p[:3] for p in points], [(i, i + 1) for i in range(len(points) - 1)], [])
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    mod(o, "SKIN")
    me.skin_vertices.new() if not me.skin_vertices else None
    for s, p in zip(me.skin_vertices[0].data, points):
        s.radius = (p[3], p[3])
    me.skin_vertices[0].data[0].use_root = True
    mod(o, "SUBSURF", levels=levels, render_levels=levels + 1)
    me.materials.append(mat)
    bpy.context.view_layer.objects.active = o
    o.select_set(True)
    bpy.ops.object.shade_smooth()
    o.select_set(False)
    return o


def cone(at, to, r, mat):
    a, b = Vector(at), Vector(to)
    d = b - a
    bpy.ops.mesh.primitive_cone_add(vertices=20, radius1=r, depth=d.length, location=(a + b) / 2, rotation=d.to_track_quat("Z", "Y").to_euler())
    o = bpy.context.object
    o.data.materials.append(mat)
    bpy.ops.object.shade_smooth()
    return o


def ball(at, scale, mat, turn=(0, 0, 0)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=40, ring_count=24, location=at, rotation=turn)
    o = bpy.context.object
    o.scale = scale
    o.data.materials.append(mat)
    bpy.ops.object.shade_smooth()
    return o


def wing(side, mat):
    """Three fingers from the shoulder, skin between them that hangs in bows."""
    root = Vector((0.18 * side, 0.3, 0.55))
    wrist = Vector((0.75 * side, 0.45, 1.75))
    tips = [Vector((2.0 * side, 0.55, 1.95)), Vector((1.95 * side, 0.5, 0.95)), Vector((1.5 * side, 0.42, 0.15)), Vector((0.55 * side, 0.3, -0.35))]
    verts, faces, N, M = [], [], 8, 8
    for a in range(len(tips) - 1):
        start = len(verts)
        for i in range(N + 1):
            s = i / N
            edge = tips[a].lerp(tips[a + 1], s)
            edge = edge.lerp(wrist, 0.20 * math.sin(math.pi * s))
            hub = wrist.lerp(root, max(0, (a + s) / 3) ** 1.5)
            for j in range(M + 1):
                p = hub.lerp(edge, j / M)
                p.y += 0.16 * math.sin(math.pi * s) * (j / M)
                verts.append(p)
        for i in range(N):
            for j in range(M):
                q = start + i * (M + 1) + j
                faces.append((q, q + 1, q + M + 2, q + M + 1))
    o = mesh("wing", verts, faces, mat, True)
    mod(o, "SOLIDIFY", thickness=0.05, offset=0)
    for i, t in enumerate(tips[:3]):
        h = wrist.lerp(root, (i / 3) ** 1.5)
        limb([(*h, 0.075), (*h.lerp(t, 0.5), 0.055), (*t, 0.025)], mat)
    limb([(*root, 0.16), (*root.lerp(wrist, 0.5), 0.11), (*wrist, 0.09), (wrist.x + 0.05 * side, wrist.y, wrist.z + 0.28, 0.02)], mat)


def dragon():
    clear()
    g = gold()
    # body, sitting, seen from a little beside
    limb([(0, 0.2, -1.0, 0.5), (0, 0.12, -0.55, 0.6), (0, 0.02, 0.0, 0.52), (0, 0.0, 0.45, 0.38), (0, 0.06, 0.9, 0.26), (0, -0.02, 1.3, 0.24), (0, -0.12, 1.5, 0.22)], g)
    # belly plates
    for i in range(7):
        z = -0.85 + i * 0.2
        ball((0, -0.36 - 0.1 * math.sin(i / 6 * math.pi), z), (0.34 - 0.025 * i, 0.16, 0.13), g, (-0.25, 0, 0))
    # head
    ball((0, -0.22, 1.68), (0.34, 0.36, 0.3), g)
    limb([(0, -0.3, 1.62, 0.25), (0, -0.62, 1.52, 0.21), (0, -0.88, 1.47, 0.16)], g)
    for s in (-1, 1):
        cone((0.16 * s, -0.08, 1.85), (0.52 * s, 0.35, 2.5), 0.1, g)
        cone((0.3 * s, -0.12, 1.62), (0.72 * s, 0.12, 1.72), 0.1, g)
        ball((0.19 * s, -0.47, 1.78), (0.1, 0.1, 0.09), g)
        ball((0.09 * s, -1.0, 1.55), (0.05, 0.05, 0.05), g)
        # arms, legs, feet with claws
        limb([(0.36 * s, -0.02, 0.35, 0.2), (0.56 * s, -0.22, -0.1, 0.16), (0.44 * s, -0.5, -0.62, 0.13), (0.4 * s, -0.58, -1.12, 0.15)], g)
        limb([(0.42 * s, 0.1, -0.7, 0.36), (0.78 * s, -0.2, -0.72, 0.3), (0.72 * s, -0.2, -1.15, 0.2), (0.78 * s, -0.62, -1.26, 0.16)], g)
        for k in (-1, 0, 1):
            cone((0.4 * s + 0.1 * k, -0.68, -1.2), (0.4 * s + 0.13 * k, -0.9, -1.3), 0.055, g)
            cone((0.78 * s + 0.1 * k, -0.74, -1.22), (0.78 * s + 0.13 * k, -0.95, -1.32), 0.055, g)
        wing(s, g)
    for i in range(3):
        cone((0, 0.14 + 0.08 * i, 1.85 - 0.3 * i), (0, 0.45 + 0.1 * i, 2.1 - 0.3 * i), 0.1, g)
    # the tail comes round to the front
    limb([(0, 0.45, -1.05, 0.34), (0.7, 0.6, -1.2, 0.26), (1.3, 0.1, -1.25, 0.19), (1.25, -0.55, -1.22, 0.13), (0.95, -0.95, -1.12, 0.08)], g)
    cone((0.97, -0.9, -1.15), (0.6, -1.25, -0.85), 0.17, g)
    # what it stands on
    bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=1.5, depth=0.34, location=(0, -0.05, -1.52))
    p = bpy.context.object
    p.data.materials.append(g)
    mod(p, "BEVEL", width=0.08, segments=4)
    for o in bpy.context.scene.objects:
        o.select_set(True)
    light((0, -8, 1), 4, 420, (1, 0.9, 0.7))
    shoot("dragon", 256, 264, 4.05, eye=(-2.6, -9.5, 1.5), look=(0, 0, 0.38))


# ------------------------------------------------------------------ the other finds
def egg():
    clear()
    m, nt, b = principled("shell", (0.9, 0.74, 0.5), Roughness=0.28)
    b.inputs["Coat Weight"].default_value = 0.6
    v, ramp, n, mix = (nt.nodes.new(k) for k in ("ShaderNodeTexVoronoi", "ShaderNodeValToRGB", "ShaderNodeTexNoise", "ShaderNodeVectorMath"))
    co = nt.nodes.new("ShaderNodeTexCoord")
    n.inputs["Scale"].default_value = 2
    mix.operation = "MULTIPLY_ADD"
    mix.inputs[1].default_value = (0.25,) * 3
    nt.links.new(co.outputs["Object"], n.inputs["Vector"])
    nt.links.new(n.outputs["Color"], mix.inputs[0])
    nt.links.new(co.outputs["Object"], mix.inputs[2])
    nt.links.new(mix.outputs[0], v.inputs["Vector"])
    v.inputs["Scale"].default_value = 2.1
    e = ramp.color_ramp.elements
    e[0].position, e[0].color, e[1].position, e[1].color = 0.27, (0.52, 0.1, 0.5, 1), 0.31, (1.0, 0.84, 0.6, 1)
    nt.links.new(v.outputs["Distance"], ramp.inputs[0])
    nt.links.new(ramp.outputs[0], b.inputs["Base Color"])
    o = ball((0, 0, 0.3), (1, 1, 1), m)
    for p in o.data.vertices:
        z = p.co.z
        p.co.x *= 1 - 0.2 * z if z > 0 else 1
        p.co.y *= 1 - 0.2 * z if z > 0 else 1
        p.co.z *= 1.42 if z > 0 else 1.1
    g = gold()
    bpy.ops.mesh.primitive_torus_add(major_radius=0.92, minor_radius=0.16, location=(0, 0, -0.42), major_segments=64, minor_segments=20)
    bpy.context.object.data.materials.append(g)
    bpy.ops.object.shade_smooth()
    for i in range(10):
        a = 2 * math.pi * i / 10
        cone((0.95 * math.cos(a), 0.95 * math.sin(a), -0.5), (1.22 * math.cos(a), 1.22 * math.sin(a), 0.12), 0.17, g)
    bpy.ops.mesh.primitive_cone_add(vertices=40, radius1=1.05, radius2=0.5, depth=0.6, location=(0, 0, -0.95))
    bpy.context.object.data.materials.append(g)
    mod(bpy.context.object, "BEVEL", width=0.06, segments=4)
    shoot("egg", 256, 288, 3.15, eye=(0, -9.5, 2.0), look=(0, 0, 0.28))


def orb():
    clear()
    m, nt, b = principled("glass", (0.15, 0.75, 1.0), Roughness=0.04, IOR=1.4)
    b.inputs["Transmission Weight"].default_value = 0.35
    b.inputs["Coat Weight"].default_value = 1
    n, ramp, lw = nt.nodes.new("ShaderNodeTexNoise"), nt.nodes.new("ShaderNodeValToRGB"), nt.nodes.new("ShaderNodeLayerWeight")
    n.inputs["Scale"].default_value, n.inputs["Detail"].default_value, n.inputs["Distortion"].default_value = 1.6, 4, 2.5
    e = ramp.color_ramp.elements
    e[0].position, e[0].color, e[1].position, e[1].color = 0.36, (0.01, 0.1, 0.5, 1), 0.66, (0.45, 1.0, 0.95, 1)
    nt.links.new(n.outputs[0], ramp.inputs[0])
    nt.links.new(ramp.outputs[0], b.inputs["Base Color"])
    nt.links.new(ramp.outputs[0], b.inputs["Emission Color"])
    b.inputs["Emission Strength"].default_value = 0.75
    ball((0, 0, 0.25), (1.05,) * 3, m)
    g = gold()
    for turn in ((math.radians(72), 0.35, 0),):
        bpy.ops.mesh.primitive_torus_add(major_radius=1.16, minor_radius=0.1, location=(0, 0, 0.25), rotation=turn, major_segments=96, minor_segments=20)
        bpy.context.object.data.materials.append(g)
        bpy.ops.object.shade_smooth()
    for i in range(3):
        a = 2 * math.pi * i / 3 - math.pi / 2
        x, y = math.cos(a), math.sin(a)
        limb([(0.3 * x, 0.3 * y, -1.15, 0.12), (0.95 * x, 0.95 * y, -0.85, 0.12), (1.14 * x, 1.14 * y, -0.25, 0.1), (0.98 * x, 0.98 * y, 0.05, 0.04)], g)
    bpy.ops.mesh.primitive_cone_add(vertices=40, radius1=0.95, radius2=0.4, depth=0.35, location=(0, 0, -1.25))
    bpy.context.object.data.materials.append(g)
    mod(bpy.context.object, "BEVEL", width=0.06, segments=4)
    shoot("orb", 256, 288, 3.0, eye=(0, -9.5, 1.7), look=(0, 0, 0.0))


def star(r, inner, n=5, depth=0.2, mat=None, at=(0, 0, 0)):
    pts = [((r if i % 2 == 0 else inner) * math.sin(math.pi * i / n), (r if i % 2 == 0 else inner) * math.cos(math.pi * i / n)) for i in range(2 * n)]
    v = [(x + at[0], at[1], z + at[2]) for x, z in pts] + [(at[0], at[1] - depth, at[2]), (at[0], at[1] + depth, at[2])]
    k = 2 * n
    f = [(i, (i + 1) % k, k) for i in range(k)] + [((i + 1) % k, i, k + 1) for i in range(k)]
    return mesh("star", v, f, mat)


def coin(r, mat, inset=True):
    bpy.ops.mesh.primitive_cylinder_add(vertices=96, radius=r, depth=0.26, rotation=(math.pi / 2, 0, 0))
    o = bpy.context.object
    o.data.materials.append(mat)
    mod(o, "BEVEL", width=0.07, segments=4)
    for big in (0.93, 0.66):
        bpy.ops.mesh.primitive_torus_add(major_radius=r * big, minor_radius=0.065, location=(0, -0.13, 0), rotation=(math.pi / 2, 0, 0), major_segments=96)
        bpy.context.object.data.materials.append(mat)
        bpy.ops.object.shade_smooth()


def talisman():
    clear()
    g = gold()
    coin(1.25, g)
    for i in range(8):
        a = 2 * math.pi * i / 8 + math.pi / 8
        ball((1.0 * math.cos(a), -0.16, 1.0 * math.sin(a)), (0.09, 0.07, 0.09), g)
    o = gem((0.02, 0.75, 0.45), (0, -0.1, 0), size=0.62)
    o.rotation_euler = (math.pi / 2, 0, 0.2)
    for s in (-1, 1):  # wings at its sides
        for i, (x, z, r) in enumerate(((1.95, 0.85, 0.14), (1.9, 0.4, 0.13), (1.7, 0.0, 0.12))):
            limb([(1.05 * s, 0, 0.1 - 0.12 * i, 0.16), ((1.05 + x) / 2 * s, 0, z * 0.5 + 0.12, r), (x * s, 0, z, 0.03)], g)
    bpy.ops.mesh.primitive_torus_add(major_radius=0.2, minor_radius=0.07, location=(0, 0, 1.45), rotation=(math.pi / 2, 0, 0))
    bpy.context.object.data.materials.append(g)
    light((0, -8, 1), 4, 420, (1, 0.9, 0.7))
    shoot("talisman", 256, 288, 4.2, eye=(-1.8, -9.5, 1.2), look=(0, 0, 0.1))


def ring():
    """A flight course: a ring to fly through."""
    clear()
    g = gold()
    bpy.ops.mesh.primitive_torus_add(major_radius=1.05, minor_radius=0.2, rotation=(math.pi / 2, 0, 0), major_segments=96, minor_segments=24)
    bpy.context.object.data.materials.append(g)
    bpy.ops.object.shade_smooth()
    star(0.62, 0.27, mat=g, depth=0.22)
    for i in range(8):
        a = 2 * math.pi * i / 8
        ball((1.05 * math.cos(a), -0.19, 1.05 * math.sin(a)), (0.1,) * 3, g)
    for s in (-1, 1):
        for i, (x, z, r) in enumerate(((2.1, 1.1, 0.16), (2.05, 0.6, 0.15), (1.8, 0.15, 0.13))):
            limb([(1.15 * s, 0, 0.1 - 0.15 * i, 0.18), ((1.15 + x) / 2 * s, 0, z * 0.5 + 0.15, r), (x * s, 0, z, 0.03)], g)
    light((0, -8, 1), 4, 420, (1, 0.9, 0.7))
    shoot("ring", 256, 192, 4.3, eye=(-2.4, -9.5, 1.2), look=(0, 0, 0.12))


def seal():
    clear()
    g = gold()
    v, f = [], []
    n = 16
    for y in (-0.1, 0.1):
        for i in range(2 * n):
            r = 1.3 if i % 2 else 1.12
            v.append((r * math.cos(math.pi * i / n), y, r * math.sin(math.pi * i / n)))
    k = 2 * n
    f = [tuple(range(k)), tuple(reversed(range(k, 2 * k)))] + [(i, i + k, (i + 1) % k + k, (i + 1) % k) for i in range(k)]
    o = mesh("edge", v, f, g)
    mod(o, "BEVEL", width=0.04, segments=3)
    coin(1.0, g)
    star(0.66, 0.29, mat=g, depth=0.25, at=(0, -0.13, 0))
    light((0, -8, 1), 4, 420, (1, 0.9, 0.7))
    shoot("seal", 128, 128, 2.8, eye=(-1.2, -9.5, 1.4))


def book(name, cover, mark):
    """One of the three games: a closed book with gold corners, standing."""
    clear()
    m, nt, b = principled("leather", cover, Roughness=0.5)
    n, bump = nt.nodes.new("ShaderNodeTexNoise"), nt.nodes.new("ShaderNodeBump")
    n.inputs["Scale"].default_value, n.inputs["Detail"].default_value = 18, 6
    bump.inputs["Strength"].default_value, bump.inputs["Distance"].default_value = 0.35, 0.03
    nt.links.new(n.outputs[0], bump.inputs["Height"])
    nt.links.new(bump.outputs[0], b.inputs["Normal"])
    paper, _, _ = principled("paper", (0.85, 0.66, 0.4), Roughness=0.9)
    g = gold()

    def box(at, size, mat, width=0.05):
        bpy.ops.mesh.primitive_cube_add(size=1, location=at)
        o = bpy.context.object
        o.scale = size
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        o.data.materials.append(mat)
        mod(o, "BEVEL", width=width, segments=4)

    box((0, 0.0, 0), (2.2, 0.5, 3.0), m, 0.12)
    box((0.06, 0.02, 0), (2.2, 0.34, 2.84), paper, 0.02)
    for s in (-1, 1):
        box((0.97 * s, -0.24, 1.36), (0.42, 0.08, 0.42), g)
        box((0.97 * s, -0.24, -1.36), (0.42, 0.08, 0.42), g)
        box((-1.12, 0, 0.8 * s), (0.1, 0.62, 0.16), g)
    bpy.ops.mesh.primitive_torus_add(major_radius=0.68, minor_radius=0.06, location=(0, -0.27, 0), rotation=(math.pi / 2, 0, 0), major_segments=96)
    bpy.context.object.data.materials.append(g)
    bpy.ops.object.shade_smooth()
    if mark == "gem":
        o = gem((0.75, 0.05, 0.95), (0, -0.3, 0), size=0.48)
        o.rotation_euler = (math.pi / 2, 0, 0.2)
    elif mark == "orb":
        mm, _, bb = principled("o", (0.05, 0.6, 1.0), Roughness=0.05)
        bb.inputs["Emission Color"].default_value, bb.inputs["Emission Strength"].default_value = (0.05, 0.6, 1, 1), 0.5
        ball((0, -0.3, 0), (0.46,) * 3, mm)
    else:
        mm, _, bb = principled("e", (1.0, 0.72, 0.5), Roughness=0.2)
        bb.inputs["Coat Weight"].default_value = 1
        ball((0, -0.3, 0), (0.37, 0.3, 0.5), mm)
    shoot(name, 288, 384, 2.95, eye=(-2.6, -9.5, 1.6))


# ------------------------------------------------------------------ frames, seen from straight ahead
def frame(name, arch=False, w=4.0, h=4.0, t=0.42):
    """A stone frame with a gold line inside; the middle is open. Blocks with gaps, so that it is masonry."""
    clear()
    s, g = stone(), gold(6, 0.03)
    N = 22

    def line(inset):
        """Around the opening: bottom left, up, over the top, down to bottom right (an arch stays open below)."""
        x, z0, z1 = w / 2 - inset, -h / 2 + (0 if arch else inset), h / 2 - inset
        if not arch:
            return [(-x, z0), (-x, z1), (x, z1), (x, z0), (-x, z0)]
        mid = h / 2 - w / 2
        return [(-x, z0), (-x, mid)] + [(-x * math.cos(a), mid + x * math.sin(a)) for a in (math.pi * i / 48 for i in range(1, 48))] + [(x, mid), (x, z0)]

    def along(pts, step):
        out, left = [], 0.0
        for (x0, z0), (x1, z1) in zip(pts, pts[1:]):
            d = math.hypot(x1 - x0, z1 - z0)
            while left < d:
                out.append((x0 + (x1 - x0) * left / d, z0 + (z1 - z0) * left / d, math.atan2(z1 - z0, x1 - x0)))
                left += step
            left -= d
        return out

    random.seed(name)
    centre = line(t / 2)
    length = sum(math.hypot(b[0] - a[0], b[1] - a[1]) for a, b in zip(centre, centre[1:]))
    count = round(length / 0.62)
    for x, z, a in along(centre, length / count)[: count + 1]:
        bpy.ops.mesh.primitive_cube_add(size=1, location=(x, random.uniform(-0.04, 0.04), z), rotation=(0, -a, 0))
        o = bpy.context.object
        o.scale = (0.62 * random.uniform(0.93, 1.04), 0.5, t * random.uniform(0.92, 1.0))
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        o.data.materials.append(s)
        mod(o, "BEVEL", width=0.07, segments=3)
        mod(o, "SUBSURF", levels=3, render_levels=4, subdivision_type="SIMPLE")
        tx = bpy.data.textures.new("c", "CLOUDS")
        tx.noise_scale = 0.28
        mod(o, "DISPLACE", texture=tx, strength=0.09, mid_level=0.5, texture_coords="GLOBAL")
        bpy.ops.object.shade_smooth()
    # mortar behind the gaps
    c = bpy.data.curves.new("g", "CURVE")
    c.dimensions, c.bevel_depth, c.bevel_resolution = "3D", 0.05, 4
    sp = c.splines.new("POLY")
    pts = line(t - 0.02)
    sp.points.add(len(pts) - 1 - (0 if arch else 1))
    for p, (x, z) in zip(sp.points, pts):
        p.co = (x, -0.22, z, 1)
    sp.use_cyclic_u = not arch
    o = bpy.data.objects.new("g", c)
    bpy.context.collection.objects.link(o)
    c.materials.append(g)
    shoot(name, round(w * 96), round(h * 96), w, eye=(0, -10, 0), persp=False)


def sill():
    """The row of stones everything stands on."""
    clear()
    s = stone((0.5, 0.26, 0.15), (0.16, 0.05, 0.09))
    random.seed(4)
    x = -4.2
    while x < 4.2:
        w = random.uniform(0.9, 1.5)
        bpy.ops.mesh.primitive_cube_add(size=1, location=(x + w / 2, random.uniform(-0.05, 0.05), 0))
        o = bpy.context.object
        o.scale = (w - 0.04, 0.6, 1.24)
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        o.data.materials.append(s)
        mod(o, "BEVEL", width=0.09, segments=3)
        mod(o, "SUBSURF", levels=4, render_levels=5, subdivision_type="SIMPLE")
        tx = bpy.data.textures.new("c", "CLOUDS")
        tx.noise_scale = 0.35
        mod(o, "DISPLACE", texture=tx, strength=0.13, mid_level=0.5, texture_coords="GLOBAL")
        bpy.ops.object.shade_smooth()
        x += w
    shoot("sill", 1100, 176, 7.8, eye=(0, -10, 0), persp=False)


def slab():
    """The plank a name or a button stands on: dark wood, gold rim."""
    for name, colour, lit in (("slab", (0.07, 0.025, 0.12), 0), ("slab-lit", (0.95, 0.5, 0.08), 1)):
        if ONLY and name not in ONLY:
            continue
        clear()
        m, nt, b = principled("s", colour, Roughness=0.42, Metallic=0.75 if lit else 0.0)
        n, bump = nt.nodes.new("ShaderNodeTexNoise"), nt.nodes.new("ShaderNodeBump")
        co, mp = nt.nodes.new("ShaderNodeTexCoord"), nt.nodes.new("ShaderNodeMapping")
        mp.inputs["Scale"].default_value = (1.2, 1, 9)
        nt.links.new(co.outputs["Object"], mp.inputs[0])
        nt.links.new(mp.outputs[0], n.inputs["Vector"])
        n.inputs["Scale"].default_value = 1.6
        bump.inputs["Strength"].default_value, bump.inputs["Distance"].default_value = 0.35, 0.05
        nt.links.new(n.outputs[0], bump.inputs["Height"])
        nt.links.new(bump.outputs[0], b.inputs["Normal"])
        bpy.ops.mesh.primitive_cube_add(size=1)
        o = bpy.context.object
        o.scale = (3.8, 0.5, 1.8)
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        o.data.materials.append(m)
        mod(o, "BEVEL", width=0.16, segments=6)
        bpy.ops.object.shade_smooth()
        g = gold(6, 0.03)
        c = bpy.data.curves.new("g", "CURVE")
        c.dimensions, c.bevel_depth, c.bevel_resolution = "3D", 0.055, 4
        sp = c.splines.new("POLY")
        r, pts = 0.22, []
        for sx, sz, a0 in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
            for i in range(9):
                a = math.radians(a0 + 90 * i / 8)
                pts.append((sx * (1.88 - r) + r * math.cos(a), sz * (0.88 - r) + r * math.sin(a)))
        sp.points.add(len(pts) - 1)
        for p, (x, z) in zip(sp.points, pts):
            p.co = (x, -0.2, z, 1)
        sp.use_cyclic_u = True
        o = bpy.data.objects.new("g", c)
        bpy.context.collection.objects.link(o)
        c.materials.append(g)
        shoot(name, 384, 192, 4, eye=(0, -10, 0), persp=False)


DO = {
    "gems": gems, "heap": heap, "dragon": dragon, "egg": egg, "orb": orb, "talisman": talisman, "ring": ring, "seal": seal,
    "book-1": lambda: book("book-1", (0.22, 0.03, 0.3), "gem"), "book-2": lambda: book("book-2", (0.01, 0.2, 0.24), "orb"),
    "book-3": lambda: book("book-3", (0.35, 0.04, 0.14), "egg"),
    "frame": lambda: frame("frame"), "arch": lambda: frame("arch", True, 4.0, 5.0), "slab": slab, "sill": sill,
}  # fmt: skip
for key, make in DO.items():
    if not ONLY or key in ONLY or any(o.startswith(key) for o in ONLY):
        make()
