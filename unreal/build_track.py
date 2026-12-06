"""Export Albert Park as a meter-scale glTF road ribbon for an Unreal blockout."""
import json
import math
import struct
from functools import lru_cache
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SOURCE = ROOT.parent / "tracks" / "albert-park.geojson"
OUTPUT = ROOT / "AlbertPark.glb"

data = json.loads(SOURCE.read_text(encoding="utf-8"))
coordinates = data["features"][0]["geometry"]["coordinates"]
assert len(coordinates) >= 3
lon, lat = coordinates[0]
points = [
    ((x - lon) * 111320 * math.cos(math.radians(lat)), (lat - y) * 111132)
    for x, y in coordinates
]
if math.dist(points[0], points[-1]) < 1:
    points.pop()

# A cyclic point sample at a fixed density gives each lane boundary the same joins.
def sample_loop(points):
    result = []
    for i, start in enumerate(points):
        previous = points[i - 1]
        end = points[(i + 1) % len(points)]
        following = points[(i + 2) % len(points)]
        steps = max(1, math.ceil(math.dist(start, end) / 6))
        for step in range(steps):
            t = step / steps
            result.append(tuple(
                .5 * ((2 * b) + (-a + c) * t + (2*a - 5*b + 4*c - d) * t**2
                      + (-a + 3*b - 3*c + d) * t**3)
                for a, b, c, d in zip(previous, start, end, following)
            ))
    return result


points = sample_loop(points)
normals = []
for i in range(len(points)):
    x0, z0 = points[i - 1]
    x1, z1 = points[(i + 1) % len(points)]
    length = math.hypot(x1 - x0, z1 - z0)
    normals.append(((z1 - z0) / length, -(x1 - x0) / length))

blob = bytearray()
views, accessors, meshes, materials, nodes = [], [], [], [], []


@lru_cache(maxsize=None)
def accessor(values, packing, kind, target):
    while len(blob) % 4:
        blob.append(0)
    start = len(blob)
    for value in values:
        blob.extend(struct.pack(packing, *value))
    views.append({"buffer": 0, "byteOffset": start, "byteLength": len(blob) - start, "target": target})
    accessors.append({
        "bufferView": len(views) - 1, "componentType": 5126 if target == 34962 else 5123,
        "count": len(values), "type": kind,
        "min": [min(column) for column in zip(*values)],
        "max": [max(column) for column in zip(*values)],
    })
    return len(accessors) - 1


def ribbon(name, left, right, height, color):
    vertices, triangles = [], []
    for (x, z), (nx, nz) in zip(points, normals):
        for offset in (left, right):
            vertices.append((x + nx * offset, height, z + nz * offset))
    for i in range(len(points)):
        j = (i + 1) % len(points)
        triangles.extend([(2*i,), (2*j,), (2*i+1,), (2*i+1,), (2*j,), (2*j+1,)])

    position = accessor(tuple(vertices), "<3f", "VEC3", 34962)
    normal = accessor(((0, 1, 0),) * len(vertices), "<3f", "VEC3", 34962)
    indices = accessor(tuple(triangles), "<H", "SCALAR", 34963)
    materials.append({"name": name, "pbrMetallicRoughness": {
        "baseColorFactor": [*color, 1], "metallicFactor": 0, "roughnessFactor": .93
    }})
    meshes.append({"name": name, "primitives": [{
        "attributes": {"POSITION": position, "NORMAL": normal},
        "indices": indices, "material": len(materials) - 1
    }]})
    nodes.append({"name": name, "mesh": len(meshes) - 1})


ribbon("Asphalt", -7.2, 7.2, 0, (.07, .075, .085))
ribbon("LeftEdge", -6.25, -6.1, .012, (.85, .85, .8))
ribbon("RightEdge", 6.1, 6.25, .012, (.85, .85, .8))
while len(blob) % 4:
    blob.append(0)
document = {
    "asset": {"version": "2.0", "generator": "FORMULA track exporter",
              "copyright": "Circuit data copyright Tomislav Bacinger. See tracks/LICENSE.md."},
    "scene": 0, "scenes": [{"nodes": list(range(len(nodes)))}],
    "nodes": nodes, "meshes": meshes, "materials": materials,
    "buffers": [{"byteLength": len(blob)}], "bufferViews": views, "accessors": accessors,
}
metadata = json.dumps(document, separators=(",", ":")).encode("utf-8")
metadata += b" " * (-len(metadata) % 4)
OUTPUT.write_bytes(
    struct.pack("<4sII", b"glTF", 2, 28 + len(metadata) + len(blob))
    + struct.pack("<I4s", len(metadata), b"JSON") + metadata
    + struct.pack("<I4s", len(blob), b"BIN\0") + blob
)
print(f"{len(points)} road stations · {OUTPUT.name}")
