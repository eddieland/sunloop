"""Oarback. Run blender -b -t 4 --python oar.py. Metres, Y up, nose at Z=0. CC0 1.0."""
import struct
import sys
from pathlib import Path
from math import sin, cos, pi, exp, sqrt

sys.path.insert(0, str(Path(__file__).parent))
from sculpt import object_from, modifier, root, Vector

parts = []
tau = 2*pi


def shell(name, rows, sides, point, paint, refine=0):
    vertices, faces = [], []
    for i in range(rows):
        for j in range(sides):
            v = len(vertices)
            w = v+1 if j+1 < sides else v+1-sides
            vertices.append(point(i, tau*j/sides))
            if i:
                faces.append((v-sides,w-sides,w,v))
    faces += [tuple(reversed(range(sides))), tuple(range(v+1-sides, v+1))]
    shape = object_from(name, vertices, faces)
    if refine:
        modifier(shape, 'SUBSURF', levels=refine)
    parts.append((shape.data, paint))


def spot(d, w):
    return exp(-(d/w)**2)


def hide(p):
    x,y,z = p
    # Broken ivory lanes continue round the brows onto the rostrum.
    lane = abs(x) - 5.4 - 2.2*sin(z*.061) + .37*cos(.62*z+x*.4)
    scales = .54 + .24*sin(x*3.1+z*1.83) + .22*sin(.64*x-1.27*z)
    line = (spot(lane,1.28)+.37*spot(lane-2, .6))*scales if y>0 else 0
    belly = min(1, max(0, (-y-3.4)*.18))
    return (35+108*line+45*belly, 71+106*line+57*belly, 89+88*line+46*belly, 100)


# Long axial sections meet on the inside of the mouth. Last channel is signed
# jaw travel about 100. Lids travel with the skull. 255 marks the corneas.
sections = [
    # z, half width, upper & lower radius, height, lip sweep, hinge, ribbing
    (-121,.22,.18,.18,.4,0,0,0),(-115,3.2,2,2,0,0,0,0),
    (-106,3.4,3,3,-.2,0,0,0),(-96,4,3.3,3.7,-.3,0,0,0),
    (-84,6,4.7,4.2,0,0,0,0),(-74,8.6,6.6,5.9,.1,0,0,0),
    (-61,11.6,8.8,8.2,.4,0,0,0),(-51,14,10.4,9.5,.4,0,0,0),
    (-40,16.5,12.3,11.2,.2,0,0,0),(-29,18.3,13.6,11.9,0,0,0,0),
    (-20,19,14,11.8,-.1,0,0,0),(-13,18.6,13.7,10.8,0,1,.04,0),
    (-8,18.2,12.2,9.4,0,3,.32,0),(-4,17.4,10.3,8.1,0,5,.63,0),
    (-1.4,16.6,7.6,6.6,0,6,.86,0),(-.5,16,5.1,4.6,0,6,.94,0),
    (.15,16.1,4.7,4.2,0,6,1,0),(.77,15.8,3.8,3.4,0,6,1,0),
    (.82,15.2,2.85,2.67,0,6,1,0),(.34,14.9,2.5,2.42,0,6,1,0),
    (-.4,14.8,2.27,2.22,0,6,1,.08),(-2,14,2.82,2.91,0,6,.93,.21),
    (-5,13.4,4.1,4,0,5,.77,.46),(-10,11.9,5.3,5.1,0,4,.54,.76),
    (-16,9.1,5.56,5.3,0,2,.34,.86),(-24,7.3,4.9,4.41,0,0,.16,.72),
    (-30,5.8,3.5,3.2,0,0,0,.6),(-36,4.2,2.2,2.1,0,0,0,.44),
    (-40,1.9,1.1,1,0,0,0,.29),(-41,.1,.1,.1,0,0,0,0)
]


def body(i,a):
    z,w,h,b,y,sweep,jaw,pleat = sections[i]
    r = 1-pleat*.105*(1+sin(18*a+.15*z+.8*cos(3*a)))
    u,v = cos(a),sin(a)
    furrow = .24*(.5+.5*cos(a*32+z*.063))*spot(z+30,23)
    arch = sweep*(.26-.63*u*u)
    return (w*r*u, y+(r*(h if v>0 else b)-furrow)*v+arch, z-sweep*u*u)


def trunk(p,i):
    k,a = divmod(i, 144)
    v = sin(tau*a/144)
    jaw = int(100+sections[k][6]*v*(50 if v>0 else 98))
    if k>=20:
        dim = max(.03,1-(k-20)*.126)
        rib = .67+.34*cos(a*pi/4+.15*p.z)
        return (93*dim*rib,54*dim*rib,78*dim*rib,jaw)
    rgb = hide(p)
    ridge = .63+.37*cos((k-17.5)*1.93) if 15<=k<=19 else 1
    return (*(c*ridge+(28 if k in (17,18) else 0) for c in rgb[:3]),jaw)


shell('Mantle, lips and gullet',len(sections),144,body,trunk)
# Subdivide the axial surface with its hinge and pigments attached.
mesh, paint = parts.pop()
data = mesh.attributes.new('dye','FLOAT_COLOR','POINT')
for v in mesh.vertices:
    data.data[v.index].color = [c/255 for c in paint(v.co,v.index)]
import bpy
modifier(bpy.context.view_layer.objects.active,'SUBSURF',levels=1)
parts.append((mesh,lambda p,i:[c*255 for c in mesh.attributes['dye'].data[i].color]))


for side in [-1,1]:
    eye = Vector((side*13.2,7.12,-7.8))
    out = Vector((side*.46,.27,.85)).normalized()
    right = Vector((out.z,0,-out.x)).normalized()
    up = out.cross(right)
    # Heavy brow, two raised eyelid margins and a recessed globe.
    socket = [(-4.1,5.2),(-2.1,6.5),(-1,6.33),(.8,5.97),(1.1,5.73),
              (1.04,5.21),(1.67,4.86),(2.57,4.13),(2.96,3.34),(2.85,2.95),(1.71,2.93)]

    def brow(i,a):
        z,r = socket[i]
        return eye+out*(z+max(0,sin(a))*1.67)+right*r*cos(a)+up*r*sin(a)*.756

    shell('Orbital ridges',len(socket),56,brow,lambda p,i:(*hide(p)[:3],221),1)

    def globe(i,a):
        k = -.66+2.22*i/24
        return eye+3.95*(out*sin(k)+(right*cos(a)+up*sin(a))*cos(k))

    shell('Eye',25,64,globe,lambda p,i:(0,0,0,255))
    for z,reach,width,bend in [(-21,33,6.2,28),(-48,24,4.2,21),(-109,28,6.1,26)]:
        def foil(i,a):
            u = i/24
            tail = z < -90
            root_x = 0 if tail else (11 if z<-40 else 13)
            x = side*(root_x+reach*(1-(1-u)**1.7))
            camber = (2*sin(5*u) if tail else 4.2*sin(5.9*u)-2.7)
            span = width*(.01+sqrt(1-u)*(.87+.54*sin(u*pi)))
            return x,camber+span*.31*sin(a)+.66*cos(a),z+span*cos(a)-bend*u**1.46

        shell('Fluke' if z<-90 else 'Oar',25,22,foil,lambda p,i:hide(p),1)
    for k in range(4):
        def gill(i,a):
            u = i/20
            r = .12+.92*sin(u*pi)
            return side*(14.2+4*sin(pi*u)+r*cos(a)-.33*k), -7+16*u, -17.7-2.85*k-4*u+r*sin(a)
        shell('Gill cover',21,12,gill,lambda p,i:hide(p),1)

for k in range(7):
    z = -24-9*k
    base = 13.96-.069*k*k-.88*k
    def sail(i,a):
        u = i/13
        r = (1-u**2)**.82
        return 2.7*r*sin(a), base-2.1+u*(6.6-.32*k),z+5.9*r*cos(a)-2.7*u*u
    shell('Scute',14,24,sail,lambda p,i:hide(p),1)

# Each pale comb blade grows into the lip. Uneven lengths and alternating
# rake break up the silhouette. Roots move with the lip on each side.
for sign in [1,-1]:
    for k in range(-26,27):
        x = .534*k
        v = sqrt(1-(x/14.92)**2)
        length = (4.05 if sign>0 else 2.54)*v*(.88+.09*cos(k*1.98)+.13*sin(k*.58))
        weight = 100+(50 if sign>0 else -98)*v
        def blade(i,a):
            u = i/8
            r = .34*(1-u**3)**.41
            return (x*(1-.057*u*u)+r*cos(a),
                    1.55-3.78*(x/15)**2+sign*(2.75*v-length*u),
                    -1.42-6*(x/15)**2+.69*r*sin(a)-.94*u*u-(-.4 if sign<0 else 0))
        shell('Comb',9,9,blade,lambda p,i,w=weight:(156,161,143,w))

count = sum(len(m.vertices) for m,_ in parts)
with (root/'oar.bin').open('wb') as f:
    f.write(struct.pack('<II',count,sum(len(m.loop_triangles) for m,_ in parts)))
    for m,color in parts:
        for v in m.vertices:
            f.write(struct.pack('<3f3h4B', *v.co, *(round(x*32767) for x in v.normal),
                                *(max(0,min(255,round(c))) for c in color(v.co,v.index))))
    offset = 0
    for m,_ in parts:
        for face in m.loop_triangles:
            f.write(struct.pack('<3I',*(i+offset for i in face.vertices)))
        offset += len(m.vertices)
print('Oarback',count)
