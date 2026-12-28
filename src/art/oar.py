"""Alongside. Blender 4.3, metres, Y up, prow at +X. CC0 1.0."""
from math import sin, cos, pi, exp
from pathlib import Path
from random import Random
import struct
import sys

from mathutils import Vector

sys.path.insert(0, str(Path(__file__).parent))
from sculpt import object_from, root

parts = []
rng = Random(219)
tau = 2*pi
# Longitudinal stations of the scale study. Map into metres before
# calculating the normals, including the low crown of the back.
stations = [(0, 0, 0, 0), (1, 6, 6.6, -6), (5, 13, 13.4, -13),
            (11, 19, 21, -20), (21, 25, 27, -25), (34, 31.5, 32, -29),
            (51, 34, 34, -31), (71, 35, 33, -31), (93, 31, 30, -29),
            (124, 23, 23, -22), (157, 13, 14, -15), (187, 7, 9, -9),
            (210, 3, 4, -4), (220, .01, .01, -.01)]


def smooth(lo, hi, x):
    a = min(1, max(0, (x-lo)/(hi-lo)))
    return a*a*(3-2*a)


def bell(x, width):
    return exp(-(x/width)**2)


def tint(c, k):
    return tuple(x*k for x in c)


def power(x, n):
    return (1 if x >= 0 else -1)*abs(x)**n


def section(d):
    for i in range(1, len(stations)):
        if d <= stations[i][0]:
            break
    a, b = stations[max(0, i-2)], stations[i-1]
    c, e = stations[i], stations[min(i+1, len(stations)-1)]
    t = (d-b[0])/(c[0]-b[0])

    def cubic(k):
        ab = (c[k]-a[k])/(c[0]-a[0])*(c[0]-b[0])
        bc = (e[k]-b[k])/(e[0]-b[0])*(c[0]-b[0])
        return b[k]+(c[k]-b[k])*t*t*(3-2*t)+t*(1-t)*(ab*(1-t)-bc*t)
    return tuple(cubic(k) for k in range(1, 4))


def metres(d, y, z):
    y = 1.69*y-8*(1-smooth(54, 149, d))
    return Vector((-d*1.83, y-.67*max(y-42, 0), 1.37*z))


# Open patches have a known outward normal at their centre. Closed forms
# use the same normal recalculation as the boat.
def surface(name, n, m, sample, outside=None):
    xyz, colors, faces = [], [], []
    w = m if outside is None else m+1
    for i in range(n+1):
        for j in range(w):
            pos, col, tag = sample(i/n, j/m)
            xyz.append(pos)
            colors.append((*col, tag))
    for i in range(n):
        for j in range(m):
            k = i*w+j
            l = i*w+(j+1) % w
            faces.append((k, k+w, l+w, l))
    if outside is None:
        faces.extend([tuple(reversed(range(w))), tuple(range(n*w, (n+1)*w))])
    mesh = object_from(name, xyz, faces).data
    if outside is not None and mesh.polygons[(n//2)*m+m//2].normal.y*outside < 0:
        mesh.flip_normals()
    mesh.update()
    mesh.calc_loop_triangles()
    parts.append((mesh, colors))


def tube(name, points, width, color, sides=8):
    def point(u, v):
        i = round(u*(len(points)-1))
        p, tag = points[i]
        along = (points[min(i+1, len(points)-1)][0]-points[max(0, i-1)][0]).normalized()
        right = along.cross(Vector((0, 1, 0))).normalized()
        up = right.cross(along)
        a = v*tau
        size = width*(.02+sin(pi*u)**.54)
        return p+(right*cos(a)+up*sin(a))*size, color, tag
    surface(name, len(points)-1, sides, point)


def hide(d, a, half=1):
    beam, top, bottom = section(d)
    c, s = cos(a), sin(a)
    side = 1 if c > 0 else -1
    z = beam*power(c, .91)
    y = (top if s > 0 else -bottom)*power(s, .92)
    # The sensory line runs through the four branchial covers.
    arch = y+3+.0026*(d-50)**2
    lateral = bell(arch, 1.35)*smooth(2, 14, d)*(1-smooth(135, 178, d))
    fold = (.5+.5*sin(.25*d+1.32*y+.017*y*y+.81*sin(.10*d)))**8
    fold *= smooth(.2, .8, abs(c))*(1-smooth(80, 156, d))*smooth(0, 3, d)
    z += side*(lateral*.82+fold*.21)
    muscle = 0
    for i in range(4):
        slit = d-54-i*6.6+.021*(y-5.4)**2+.137*y
        cover = bell(y-11, 24)*smooth(.42, .9, abs(c))
        muscle += cover*bell(slit, 1.37)
        z += side*cover*(2.27*bell(slit-2.18, 2.12)-2.19*bell(slit, 1.24))
    y += 1.7*sin(d*.055)-smooth(95, 220, d)*17
    y += 4*smooth(.17, .54, s)*smooth(22, 52, d)*(1-smooth(89, 145, d))
    # A line of worn, low dorsal bosses breaks through briefly offshore.
    ridge = smooth(36, 58, d)*(1-smooth(96, 124, d))*smooth(.7, .99, s)
    scute = (.5+.5*sin(.71*d+.03*z*z))**3*bell(z, 4.1)*ridge
    p = metres(d, y, z)
    p.y += scute*2.7
    pale = 1-smooth(-.67, .24, s+.062*sin(d*.11))
    col = tuple(x+(b-x)*pale for x, b in zip((42, 59, 66), (122, 132, 124)))
    col = tint(col, (1-.88*muscle)*(1-.32*fold+.24*lateral+.36*scute))
    # Weight is in half metres. The joint dies out just ahead of the gills.
    weight = (22 if half > 0 else -72)*(1-smooth(0, 43, d))
    return p, col, 100+weight


def jaw(half):
    # Reuse exactly the same stations along the upper and lower edges.
    lip = 86
    aft = 176

    def shell(u, v):
        i = u*(lip+aft)
        d = 43*(i/lip)**2 if i <= lip else 43+177*((i-lip)/aft)**1.32
        return hide(d, half*pi*v, half)
    surface('Forehead' if half > 0 else 'Mandible', lip+aft, 96, shell, half)

    def rim(u):
        return hide(43*u*u, 0 if u >= 0 else pi, half)

    def lining(u, v):
        h = 2*u-1
        p, _, tag = rim(h)
        arch = (1-h*h)*sin(pi*v)
        # Offset, longitudinal folds and transverse ridges behind the comb.
        lane = h*52+1.4*sin(8*v+3*h)
        rib = (.5+.5*cos(lane))**4
        corrugation = (.5+.5*sin(75*v+3*h*h))**6
        p.x += (-151-p.x)*v
        p.z *= 1-.94*v**1.72
        p.y += -12*v+half*arch*(4.5-2.5*rib-1.4*corrugation)
        coat = (.28+.72*exp(-3.7*v))*(1-.44*rib-.23*corrugation)
        return p, tint((114, 74, 76), coat), 100+(tag-100)*(1-v)
    surface('Palate' if half > 0 else 'Throat', 2*lip, 51, lining, -half)

    for line in range(2):
        path = []
        for i in range(2*lip+1):
            u = i/lip-1
            p, _, tag = rim(u)
            p.y += half*(.45+line*1.53)*(1-u**4)
            p.x -= .64*line
            p.z *= 1+.003*line
            path.append((p, tag))
        tube('Lip', path, 1.34-.2*line, (72, 83, 79) if not line else (44, 62, 68), 9)

    # Combs stow together between the lips. Their tips travel less than
    # their roots as the lower jaw falls. Each has a different broken edge.
    for side in (-1, 1):
        for i in range(41):
            h = side*((i+.48)/41)**.73*.90
            root, _, weight = rim(h)
            root.x -= 2.4+rng.random()*1.6
            root.z *= .965
            root.y += .31*half
            reach = (1-h*h)*rng.uniform(3, 10.4)*(1 if half > 0 else .62)
            bend = rng.uniform(.7, 2.7)
            radius = rng.uniform(.24, .62)
            tooth = tint((153, 166, 148), rng.uniform(.67, 1.1))

            def plate(u, v):
                a = v*tau
                w = (.013+(1-u)**.57)*radius
                p = root+Vector((-bend*u*u+w*cos(a), -.58*half*u, -side*u*u+1.22*w*sin(a)))
                return p, tint(tooth, .51+.49*u), weight-half*reach*2*u
            surface('Filter', 6, 6, plate)


def eye(side):
    p, _, _ = hide(37, .5)
    along = Vector((1.83, 0, -.225*1.37)).normalized()
    up = Vector((0, 1.69, -.458*1.37)).normalized()
    axis = along.cross(up).normalized()

    def mirror(q):
        return (q.x, q.y, q.z*side)

    def globe(u, v):
        k, a = (u-.5)*(pi-.001), tau*v
        x, y, z = cos(k)*cos(a), cos(k)*sin(a), sin(k)
        point = p+along*(x*9.06)+up*(y*4.27)+axis*(z*2.41+.96)
        # Store the local corneal normal for tracking independently of the bank.
        return mirror(point), tuple(127.5*(1+t) for t in (x, y, z)), 230
    surface('Cornea', 34, 68, globe)
    for k in range(3):
        for sign in (1, -1):
            path = []
            for i in range(75):
                t = i/74
                v = 2*t-1
                point = p+axis*(1.9-.72*k-2.55*v*v)+along*(v*(10.1+3.2*k))
                point += up*(sign*(3.63+1.28*k)*sin(pi*t)**.77+.35*v+.22*k)
                path.append((Vector(mirror(point)), 100))
            tube('Orbit', path, 1.1-.26*k, (47, 67, 74) if sign > 0 else (70, 85, 87), 9)


def fins(side):
    def paddle(u, v):
        a = v*tau
        w = (1-u)**.64*(13+6*sin(pi*u))
        d = 68+58*u+w*cos(a)
        y = -16-u*32-6*sin(4.2*u)+3.6*sin(a)*(1-u)**.81
        z = side*(23+23*u-6*u*u)
        return metres(d, y, z), tint((58, 82, 89), .85+.13*sin(a)+.12*cos(1.2*d)), 100
    surface('Pectoral', 68, 36, paddle)

    def fluke(u, v):
        a = tau*v
        return metres(211-12*(1-u)**.7*cos(a)+23*u, -16+u*side*37, -1+3*(1-u)*sin(a)), (46, 65, 73), 100
    surface('Caudal keel', 48, 30, fluke)


for half in (-1, 1):
    jaw(half)
    eye(half)
    fins(half)

count = sum(len(m.vertices) for m, _ in parts)
total = sum(len(m.loop_triangles) for m, _ in parts)
print('Vertices, triangles:', count, total)
with (root/'oar.bin').open('wb') as f:
    f.write(struct.pack('<II', count, total))
    for mesh, colors in parts:
        for v in mesh.vertices:
            f.write(struct.pack('<3f3h4B', *v.co, *(round(x*32767) for x in v.normal),
                                *(min(255, max(0, round(x))) for x in colors[v.index])))
    offset = 0
    for mesh, _ in parts:
        for face in mesh.loop_triangles:
            f.write(struct.pack('<3I', *(idx+offset for idx in face.vertices)))
        offset += len(mesh.vertices)
