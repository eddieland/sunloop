"""Original Sunloop models. Run with blender -b -t 4 --python sculpt.py. CC0 1.0."""
import math
import struct
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

root = Path(__file__).resolve().parent
sin, cos, pi = math.sin, math.cos, math.pi
bpy.ops.wm.read_factory_settings(use_empty=True)


def object_from(name, vertices, faces):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    return obj


def modifier(obj, kind, **settings):
    op = obj.modifiers.new(kind, kind)
    for k, v in settings.items():
        setattr(op, k, v)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=op.name)


def join(parts):
    bpy.ops.object.select_all(action='DESELECT')
    for obj in parts:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    return parts[0]


def loft(name, rings, sides=32):
    # Sections along the middle metacarpal, in millimetres, Y up, fingertips towards -Z.
    verts, faces = [], []
    for i, (along, x, y, r, h) in enumerate(rings):
        k = len(verts)
        for j in range(sides):
            a = j*2*pi/sides
            verts.append((x + r*cos(a), y + h*sin(a), -along))
            if i:
                v, w = k+j, k+(j+1)%sides
                faces.append((v-sides, v, w, w-sides))
    faces.append(tuple(range(sides)))
    faces.append(tuple(reversed(range(k, k+sides))))
    obj = object_from(name, verts, faces)
    modifier(obj, 'SUBSURF', levels=2)
    return obj


def baked(obj, name, color, unit, radius):
    mesh = obj.data
    mesh.calc_loop_triangles()
    points = [v.co.copy() for v in mesh.vertices]
    faces = [tuple(f.vertices) for f in mesh.loop_triangles]
    tree = BVHTree.FromPolygons(points, faces, all_triangles=True)
    count = 24
    rays = []
    for j in range(count):
        t = (j+0.5)/count
        rays.append(Vector((math.sqrt(t)*sin(2.4*j), math.sqrt(t)*cos(2.4*j), math.sqrt(1-t))))
    with (root / (name + '.bin')).open('wb') as out:
        out.write(struct.pack('<II', len(points), len(faces)))
        for v in mesh.vertices:
            n = v.normal
            q = n.to_track_quat('Z', 'Y')
            p = v.co + n*radius*0.001
            ao = 0
            for d in rays:
                hit = tree.ray_cast(p, q@d, radius)[3]
                if hit is not None:
                    ao += (1-hit/radius)/count
            rgb = color(v.co, n, ao)
            out.write(struct.pack('<3f3h3Bx', *(v.co*unit), *(round(f*32767) for f in n),
                                  *(max(0, min(255, round(f))) for f in rgb)))
        for f in faces:
            out.write(struct.pack('<3I', *f))
    print(name, len(points), len(faces), flush=True)


def hand():
    body = loft('Left hand', [
        (-525,-21,-37,49,51),(-354,-17,-20,46,48),(-257,-12,-7,48,49),(-179,-7,-5,47,46),
        (-133,-3,-2,42,40),(-84,0,0,37,33),(-43,0,-1,32,26),(-20,1,-1,31,24),(-9,1,0,32,23),
        (0,0,0,31,22),(17,1,-2,33,23),(41,3,-3,39,22),(61,1,-3,42,20),(80,0,-4,43,18),
        (92,1,-5,41,13),(100,4,-5,32,6)])
    parts = [body]
    digits = []
    for j, (x, l, width) in enumerate([(-31,61,8.6),(-11.3,76,9.65),(10.8,84,10.1),(31.9,76,9.8)]):
        start = 86 if j == 0 else 90
        def section(t, size, rise=0, roundness=0.95):
            h = -5 - t*3 - t*t*(14 - 2*j) - 0.004*x*x
            dx = x*(0.97 + 0.227*t) - t*t*4
            return (start + l*t, dx, h+rise, width*size, width*roundness*size)
        parts.append(loft('Digit', [section(-0.17,1.27,1.9),section(0,1.18,1.2,1.28),
            section(0.12,1.12,1),section(0.3,0.98),section(0.43,1.03,1.38),
            section(0.5,0.97,0.65),section(0.66,0.87),section(0.733,0.91,0.4),
            section(0.797,0.86),section(0.86,0.85),section(0.925,0.83,-0.58),section(0.98,0.6,-1),
            section(1.011,0.18,-1.25)]))
        digits.append(section(0.9,1))
    parts += [loft('Thenar', [(6,8,-4,20,18),(18,18,-4,21,19),(42,23,-10,25,21),
                             (64,31,-12,19,16),(84,32,-9,8,8)]),
              loft('Thumb', [(23,27,-9,10,11),(39,34,-12,16,14),(52,42,-15,15,15),
                             (64,51,-15,14,13),(76,59,-17,12,11),(82,62,-19,12,12),
                             (89,64,-22,11,10),(99,66,-26,10,9),(109,67,-30,8,6),(113,67,-31,3,3)])]
    skin = join(parts)
    skin.data.remesh_voxel_size = 1.12
    bpy.ops.object.voxel_remesh()
    modifier(skin,'SMOOTH',factor=0.81,iterations=9)
    # Raised knuckles and tendons converge towards the wrist. Fade each rise into the dorsum.
    for v in skin.data.vertices:
        x,y,z = v.co
        a = -z
        if y > 0 and -48 < a < 98:
            rise = 0
            for k in (-31,-11,11,31):
                d = x - k*(0.58+0.0045*a)
                rise += 2.1 * math.exp(-(d/3.9)**2 - ((a-37)/51)**2)
                rise += 2.7 * math.exp(-((x-k)/6.9)**2 - ((a-83)/7.3)**2)
            v.co.y += rise*min(1,y/8)*min(1,(98-a)/8)
    modifier(skin,'DECIMATE',ratio=min(1,49000/len(skin.data.polygons)))
    modifier(skin,'SMOOTH',factor=0.45,iterations=2)
    # Work in anatomical coordinates. Keep the paired extensor ridges
    # separate on the dorsum and softer towards the wrist.
    def mark(d, width):
        return math.exp(-(d/width)**2)
    for v in skin.data.vertices:
        x,y,z = v.co
        if y > 0 and -80 < z < 62:
            fade = min(1,y/7)*mark(z+29,51)
            for k in (-31,-11,11,31):
                line = x-k*(.6-.0044*z)
                v.co.y += fade*(.96*mark(line,2.9)-.43*mark(line-4,2.2))
    def color(p,n,ao):
        x,y,z=p
        a = -z
        back = max(0,n.y)
        palm = max(0,-n.y)
        shade = 1-ao*.79
        bump = 0
        for k in (-31,-11,11,31):
            bump += mark(x-k,8)*mark(a-83,9)
        tip = min(1,max(0,(a-137+max(0,-x-21))/23))
        joint = mark(a-121+max(0,-x-21)*.43,6)
        thumb = mark(x-66,12)*mark(a-97,14)
        red = min(1,.88*bump+.62*joint+.68*tip+thumb)
        inner = palm*(.42+.58*mark(a,67))
        vessel = x-14*sin(z*.026)-4*sin(z*.088)-.93*cos(z*.21)
        veins = mark(vessel,2.7)*mark(z-36,87)
        veins += mark(vessel-12+9*sin(z*.031),1.8)*mark(z+16,48)
        veins += mark(x+20-5*cos(z*.053),2.8)*mark(z-86,111)
        blue = veins*back
        flush = .023*sin(z*.17+x*.26)*cos(.16*x-.27*y)+.014*sin(x*.79+y*.41+z*.33)
        return tuple((shade+flush)*c for c in (211+15*red+18*inner-30*blue,
                151-28*red+34*inner-6*blue,131-13*red+32*inner+2*blue))
    baked(skin,'arm',color,0.001,18)
    nails=[]
    for i, (_,x,y,w,_) in enumerate(digits):
        a = (86 if i==0 else 90) + (61,76,84,76)[i]*0.885
        nails.append(loft('Nail',[(a+t,x-0.11*t,y+0.68*w-0.34*t,r*w,1.65)
                                    for t,r in [(-6,0.24),(-5.6,0.5),(0,0.61),(4.3,0.56),(5,0.26)]]))
    nails.append(loft('Thumbnail',[(95+t,65, -19-t*0.39,r,1.5)
                                   for t,r in [(-7,3),(-6,6),(2,7),(6,6),(7,3)]]))
    # Lay the plates over the actual remeshed fingertips. An analytic height
    # left most of the thumb plate and the little finger under the skin.
    top = BVHTree.FromPolygons([v.co for v in skin.data.vertices],
                               [f.vertices[:] for f in skin.data.polygons])
    for i, plate in enumerate(nails):
        for v in plate.data.vertices:
            x,y,z = v.co
            q = top.ray_cast(Vector((x,45,z)),Vector((0,-1,0)))[0]
            if q is not None:
                v.co.y = q.y+.26+.66*v.normal.y
    def plate_color(p,n,ao):
        x,y,z=p
        middle = 95 if x>50 else 139 if x<-30 else 164 if 0<x<20 else 157
        edge = min(1,max(0,(-z-middle-2.5)*.72))
        base = mark(z+middle-4,1.32)
        return tuple((1-.36*ao)*c for c in (242+12*edge,176+53*edge+29*base,175+36*edge+18*base))
    baked(join(nails),'nails',plate_color,0.001,2)


if __name__ == "__main__":
    hand()
