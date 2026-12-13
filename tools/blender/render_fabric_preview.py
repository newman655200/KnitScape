"""FT-3: one lit fabric preview or a color/ground calibration report.

blender -b --factory-startup --python-exit-code 1 -P this_file.py --
  --in export_dir --out output_dir --view oblique --size-mm 10
  --face technicalFace [--width 1600 --height 1200 --samples 128 --device GPU]
  [--calibrate]
Scene coordinates retain the baker's numeric millimetres. Lighting is an
appearance setting, not a measured yarn or fabric property.
"""
import argparse
import hashlib
import json
import math
from pathlib import Path
import struct
import sys
import tempfile
import time

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

import bake_knit_texture as baker


# Presentation constants, shared by normal previews and --calibrate. They are
# not measured yarn properties and are never fitted to a project's colors.
# For a Lambertian plane normal to the key: L_out = albedo * (L_world + E_key/pi).
# The fixed 0.8 + 0.2 split gives unit reference illumination at 0 EV.
EXPOSURE_EV = 0.
WORLD_COLOR_LINEAR_RGB = (1., 1., 1.)
WORLD_STRENGTH = .8
KEY_DIRECTION_TO_SOURCE = (-.4, -.4, 1.3)
KEY_IRRADIANCE = .2 * math.pi
KEY_ANGLE_DEGREES = 5.
BOARD_COLOR_SRGB = (.72, .72, .72)
BOARD_ROUGHNESS = .85
BOARD_MINIMUM_GAP_MM = .25
CALIBRATION_ROUGHNESS = .8
CALIBRATION_SPECULAR_IOR_LEVEL = 0.
CALIBRATION_IMAGE_SIZE = 256
CALIBRATION_EDGE_FRACTION = .1
CALIBRATION_TOLERANCE = 10
LUMINANCE_WEIGHTS = (.2126, .7152, .0722)
MEMORY_LIMIT_BYTES = 8 * 1024**3


def positive_float(value):
    number = float(value)
    if not math.isfinite(number) or number <= 0:
        raise argparse.ArgumentTypeError('must be a finite positive number')
    return number


def positive_int(value):
    number = int(value)
    if number <= 0:
        raise argparse.ArgumentTypeError('must be a positive integer')
    return number


def parse_args():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--in', dest='input_dir', type=Path, required=True)
    parser.add_argument('--out', dest='output_dir', type=Path, required=True)
    parser.add_argument('--view', choices=('oblique', 'top'), required=True)
    parser.add_argument('--size-mm', type=positive_float, required=True)
    parser.add_argument('--face', choices=('technicalFace', 'technicalBack'), required=True)
    parser.add_argument('--width', type=positive_int, default=1600)
    parser.add_argument('--height', type=positive_int, default=1200)
    parser.add_argument('--samples', type=positive_int, default=128)
    parser.add_argument('--device', choices=('CPU', 'GPU'), default='GPU')
    parser.add_argument('--calibrate', action='store_true',
                        help='report assigned-yarn swatches and hole/board brightness; do not save a fabric preview')
    args = parser.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
    args.input_dir = args.input_dir.resolve()
    args.output_dir = args.output_dir.resolve()
    if not (args.input_dir/'structure.json').is_file():
        parser.error(f'--in must contain structure.json: {args.input_dir}')
    return args


def read_structure(input_dir):
    source = (input_dir/'structure.json').read_bytes()
    data = json.loads(source)
    if data.get('format') != 'knitscape-structure-centerlines' or data.get('version') != 1:
        raise ValueError('Expected knitscape-structure-centerlines version 1')
    if data.get('units') != 'mm' or data['cell'].get('S', 0) != 0:
        raise ValueError('Preview requires millimetre units and a rectangular S=0 cell')
    W, H = data['cell']['W'], data['cell']['H']
    if not all(math.isfinite(v) and v > 0 for v in (W, H)) or not data['yarns']:
        raise ValueError('Cell W/H must be positive and yarns must not be empty')
    minimum = np.full(3, math.inf)
    maximum = np.full(3, -math.inf)
    for yarn in data['yarns']:
        samples = yarn['samples']
        points = np.asarray(samples['points'], dtype=np.float64)
        tangents = np.asarray(samples['tangents'], dtype=np.float64)
        arcs = np.asarray(samples['arcLengths'], dtype=np.float64)
        if points.ndim != 2 or points.shape[1] != 3 or len(points) < 2:
            raise ValueError(f"Invalid point samples: {yarn['id']}")
        if tangents.shape != points.shape or arcs.shape != (len(points),):
            raise ValueError(f"Unequal sample arrays: {yarn['id']}")
        if not all(np.all(np.isfinite(a)) for a in (points, tangents, arcs)):
            raise ValueError(f"Non-finite sample data: {yarn['id']}")
        if np.any(np.linalg.norm(tangents, axis=1) < 1e-12):
            raise ValueError(f"Zero sample tangent: {yarn['id']}")
        if not np.allclose(points[-1]-points[0], [W, 0, 0], rtol=0, atol=1e-7):
            raise ValueError(f"Nonperiodic endpoints: {yarn['id']}")
        diameter = yarn['diameterMm']
        if not math.isfinite(diameter) or diameter <= 0:
            raise ValueError(f"Invalid diameter: {yarn['id']}")
        params = yarn['materialParameters']
        repeat = params['adjustedRepeatLengthMm']
        if not math.isfinite(repeat) or repeat <= 0:
            raise ValueError(f"Invalid per-curve texture repeat: {yarn['id']}")
        radius = baker.outer_radius(data, yarn)
        minimum = np.minimum(minimum, points.min(axis=0)-radius)
        maximum = np.maximum(maximum, points.max(axis=0)+radius)
    return data, hashlib.sha256(source).hexdigest(), minimum, maximum


def point_at(obj, target=(0, 0, 0)):
    obj.rotation_euler = (Vector(target)-obj.location).to_track_quat('-Z', 'Y').to_euler()


def camera_and_footprint(scene, args, z_limit):
    camera_data = bpy.data.cameras.new('FabricPreviewCamera')
    camera_data.sensor_fit = 'HORIZONTAL'
    camera_data.dof.use_dof = False
    camera_data.clip_start = .001
    camera = bpy.data.objects.new('FabricPreviewCamera', camera_data)
    scene.collection.objects.link(camera)
    scene.camera = camera
    if args.view == 'top':
        camera_data.type = 'ORTHO'
        camera_data.ortho_scale = args.size_mm
        distance = max(2*args.size_mm, 4*z_limit+5)
        camera.location = (0, 0, distance)
        tilt = 0.
    else:
        camera_data.type = 'PERSP'
        camera_data.lens = 50.
        camera_data.sensor_width = 36.
        distance = args.size_mm*camera_data.lens/camera_data.sensor_width
        tilt = 30.
        angle = math.radians(tilt)
        camera.location = (0, -distance*math.sin(angle), distance*math.cos(angle))
        if camera.location.z <= z_limit+.001:
            raise ValueError('--size-mm places the perspective camera inside the fabric z envelope')
    point_at(camera)
    camera_data.clip_end = max(100, 10*(distance+z_limit))
    bpy.context.view_layer.update()
    intersections = []
    corner_depths = []
    rotation = camera.matrix_world.to_3x3()
    for corner in camera_data.view_frame(scene=scene):
        if args.view == 'top':
            origin = camera.matrix_world @ Vector((corner.x, corner.y, 0))
            direction = rotation @ Vector((0, 0, -1))
        else:
            origin = camera.location.copy()
            direction = rotation @ corner
        for z in (-z_limit, z_limit):
            if direction.z >= -1e-12:
                raise ValueError('Camera corner ray does not point toward the fabric')
            point = origin + float((z-origin.z)/direction.z)*direction
            intersections.append(point)
            corner_depths.append(-(camera.matrix_world.inverted() @ point).z)
    lower = [min(p[axis] for p in intersections) for axis in range(2)]
    upper = [max(p[axis] for p in intersections) for axis in range(2)]
    # A conservative pixel pitch is included even though no centerline points are removed.
    pitch = args.size_mm/args.width
    if args.view == 'oblique':
        tan_x = camera_data.sensor_width/(2*camera_data.lens)
        tan_y = tan_x*args.height/args.width
        pitch *= min(corner_depths)/distance/math.sqrt(1+tan_x*tan_x+tan_y*tan_y)
    return camera, {
        'type': camera_data.type, 'view': args.view, 'tiltFromNormalDegrees': tilt,
        'positionMm': list(camera.location), 'targetMm': [0, 0, 0],
        'rotationEulerRadians': list(camera.rotation_euler), 'distanceToOriginMm': distance,
        'horizontalCoverageAtOriginMm': args.size_mm,
        'sensorFit': camera_data.sensor_fit, 'lensMm': camera_data.lens,
        'sensorWidthMm': camera_data.sensor_width,
        'orthographicScaleMm': args.size_mm if args.view == 'top' else None,
        'depthOfField': False, 'clipMm': [camera_data.clip_start, camera_data.clip_end],
        'footprintMethod': 'four camera corner rays intersect both +/-zLimit planes; union for both faces',
        'bothFacesZEnvelopeMm': [-z_limit, z_limit],
        'footprintMinMm': lower, 'footprintMaxMm': upper,
        'centerHorizontalPixelPitchMm': args.size_mm/args.width,
        'conservativeMinimumPixelPitchMm': pitch,
    }


def make_fabric(scene, data, args, source_min, source_max, camera_meta):
    W, H = data['cell']['W'], data['cell']['H']
    center = np.array([W/2, H/2, 0.])
    local_min, local_max = source_min-center, source_max-center
    footprint_radius = np.maximum(np.abs(camera_meta['footprintMinMm']),
                                  np.abs(camera_meta['footprintMaxMm']))
    curve_radius = np.maximum(np.abs(local_min[:2]), np.abs(local_max[:2]))
    # Include the full displacement of every source yarn and one extra period
    # beyond the visible slab, so no first/last open ring can enter the frame.
    kx = math.ceil((footprint_radius[0]+curve_radius[0])/W)+1
    ky = math.ceil((footprint_radius[1]+curve_radius[1])/H)+1
    sign = 1 if args.face == 'technicalFace' else -1
    max_diameter = max(y['diameterMm'] for y in data['yarns'])
    mesh_reports = []
    actual_min = np.full(3, math.inf)
    actual_max = np.full(3, -math.inf)
    for yarn in data['yarns']:
        scale, thickness = baker.section_scales(data, yarn)
        vertices, faces, uvs, segments = baker.sweep(yarn, W, baker.RADIAL, 0, 0,
                                                     width_scale=scale, thickness_scale=thickness)
        mesh = bpy.data.meshes.new(yarn['id'])
        mesh.from_pydata(vertices, [], faces)
        mesh.update()
        vertex_array = np.asarray(vertices)
        mesh_min, mesh_max = vertex_array.min(axis=0), vertex_array.max(axis=0)
        del vertex_array
        layer = mesh.uv_layers.new(name='ScanUV')
        indices = np.empty(len(mesh.loops), dtype=np.int32)
        mesh.loops.foreach_get('vertex_index', indices)
        uv_data = np.asarray(uvs, dtype=np.float32)[indices]
        if sign == -1:
            # Same actual UV reflection as baker.render_face: it also changes
            # NormalMap's tangent basis, unlike merely reflecting shader UVs.
            cmin, cmax = yarn['materialParameters']['coreBand']
            uv_data[:, 1] = 2-cmin-cmax-uv_data[:, 1]
        layer.data.foreach_set('uv', uv_data.reshape(-1))
        mesh.polygons.foreach_set('use_smooth', np.ones(len(mesh.polygons), dtype=np.bool_))
        mesh.materials.append(baker.material_nodes(yarn, args.input_dir, max_diameter,
                                                  (source_min[2], source_max[2])))
        mesh.update()
        ribbon = None
        if 'hairBand' in yarn['materialParameters']:
            ribbon = baker.ribbon_mesh(yarn, W, 0, 0, scale, args.input_dir, preview=True)
            if sign == -1:
                baker.reflect_scan_v(ribbon, yarn)
            coords = np.empty(len(ribbon.vertices)*3, dtype=np.float32)
            ribbon.vertices.foreach_get('co', coords)
            mesh_min = np.minimum(mesh_min, coords.reshape(-1, 3).min(axis=0))
            mesh_max = np.maximum(mesh_max, coords.reshape(-1, 3).max(axis=0))
        for py in range(-ky, ky+1):
            for px in range(-kx, kx+1):
                obj = bpy.data.objects.new(f"{yarn['id']}:x{px}:y{py}", mesh)
                obj.location = (sign*(px*W-center[0]), py*H-center[1], 0)
                if sign == -1:
                    obj.rotation_euler.y = math.pi
                scene.collection.objects.link(obj)
                if ribbon:
                    strip = bpy.data.objects.new(f'Hair {obj.name}', ribbon)
                    strip.location = obj.location
                    strip.rotation_euler = obj.rotation_euler
                    scene.collection.objects.link(strip)
        lower = mesh_min-center+np.array([-kx*W, -ky*H, 0])
        upper = mesh_max-center+np.array([kx*W, ky*H, 0])
        if sign == -1:
            lower, upper = np.array([-upper[0], lower[1], -upper[2]]), np.array([-lower[0], upper[1], -lower[2]])
        actual_min = np.minimum(actual_min, lower)
        actual_max = np.maximum(actual_max, upper)
        mesh_reports.append({
            'id': yarn['id'], 'yarnId': yarn['yarnId'], 'role': yarn.get('role'),
            'sourceSampleCount': len(yarn['samples']['points']),
            'retainedSampleCount': len(yarn['samples']['points']),
            'verticesPerSharedMesh': len(vertices), 'polygonsPerSharedMesh': len(faces),
            'instanceCount': (2*kx+1)*(2*ky+1), 'diameterMm': yarn['diameterMm'],
            'diameterProvenance': yarn.get('diameterProvenance'),
            'textureRepeatCount': yarn['materialParameters']['repeatCount'],
            'adjustedRepeatLengthMm': yarn['materialParameters']['adjustedRepeatLengthMm'],
            'coreBand': yarn['materialParameters']['coreBand'],
            'normalGreen': yarn['materialParameters']['normalGreen'],
            'materialFiles': yarn['materialParameters'].get('files', {}),
        })
        if ribbon:
            mesh_reports[-1]['hairVertices'] = len(ribbon.vertices)
        del vertices, faces, uvs, segments, indices, uv_data
    bpy.context.view_layer.update()
    return {
        'cellMm': {'W': W, 'H': H, 'S': 0},
        'sourceCellCenterTranslationMm': (-center).tolist(),
        'faceTransform': 'identity' if sign == 1 else '(x,y,z)->(-x,y,-z)',
        'xPeriodIndices': [-kx, kx], 'yPeriodIndices': [-ky, ky],
        'xPeriodCount': 2*kx+1, 'yPeriodCount': 2*ky+1,
        'nominalBlockSizeMm': [(2*kx+1)*W, (2*ky+1)*H],
        'actualMeshBoundsMinMm': actual_min.tolist(), 'actualMeshBoundsMaxMm': actual_max.tolist(),
        'coveragePadding': 'full source-curve extent plus at least one extra cell outside corner-ray envelope',
        'sharedMeshCount': sum(1 + ('hairVertices' in row) for row in mesh_reports),
        'totalInstances': sum(row['instanceCount']*(1 + ('hairVertices' in row)) for row in mesh_reports),
        'totalUniqueVertices': sum(row['verticesPerSharedMesh'] + row.get('hairVertices', 0) for row in mesh_reports),
        'radialSegments': baker.RADIAL, 'maximumCenterlineDeviationMm': 0,
        'centerlineDeviationBasis': 'all original exported samples retained; same piecewise-linear segments; no interpolation or decimation',
        'quarterPixelToleranceMm': camera_meta['conservativeMinimumPixelPitchMm']/4,
        'meshes': mesh_reports,
    }


def lighting_and_board(scene, args, fabric_meta, z_limit, max_diameter):
    size = args.size_mm
    light_data = bpy.data.lights.new('NeutralKey', 'SUN')
    light_data.energy = KEY_IRRADIANCE
    light_data.angle = math.radians(KEY_ANGLE_DEGREES)
    light_data.color = (1, 1, 1)
    if hasattr(light_data, 'normalize'):
        light_data.normalize = True
    light = bpy.data.objects.new('NeutralKey', light_data)
    light.location = KEY_DIRECTION_TO_SOURCE
    point_at(light)
    scene.collection.objects.link(light)
    bounds = np.maximum(np.abs(fabric_meta['actualMeshBoundsMinMm']),
                        np.abs(fabric_meta['actualMeshBoundsMaxMm']))
    half_x, half_y = 2*bounds[0]+size, 2*bounds[1]+size
    z = -z_limit-max(BOARD_MINIMUM_GAP_MM, max_diameter)
    mesh = bpy.data.meshes.new('LightGrayBacking')
    mesh.from_pydata([(-half_x, -half_y, z), (half_x, -half_y, z),
                      (half_x, half_y, z), (-half_x, half_y, z)], [], [(0, 1, 2, 3)])
    mesh.update()
    board = bpy.data.objects.new('LightGrayBacking', mesh)
    scene.collection.objects.link(board)
    material = bpy.data.materials.new('LightGrayBacking')
    material.use_nodes = True
    bsdf = material.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = (*baker.linear_rgb(BOARD_COLOR_SRGB), 1)
    bsdf.inputs['Roughness'].default_value = BOARD_ROUGHNESS
    mesh.materials.append(material)
    scene.world.use_nodes = True
    background = scene.world.node_tree.nodes.get('Background')
    background.inputs['Color'].default_value = (*WORLD_COLOR_LINEAR_RGB, 1)
    background.inputs['Strength'].default_value = WORLD_STRENGTH
    return board, {
        'lights': [{'name': light.name, 'type': 'SUN',
                    'direction': list((-light.location).normalized()),
                    'irradianceWattsPerSquareMeterBlender': KEY_IRRADIANCE,
                    'angleDegrees': KEY_ANGLE_DEGREES, 'colorLinearRGB': [1, 1, 1]}],
        'worldBackgroundLinearRGB': list(WORLD_COLOR_LINEAR_RGB), 'worldStrength': WORLD_STRENGTH,
        'powerScaling': 'none; directional light and uniform world radiance are size independent',
        'provenance': {'source': 'FT-3-1c fixed presentation lighting', 'confidence': 'ASSUMPTION',
                       'derivationPrinciple': 'Lambertian normal-facing reference: L_out = albedo * (0.8 + (0.2*pi)/pi); no per-project adjustment',
                       'applicableState': 'appearance only; not measured material properties'},
        'backingBoard': {'zMm': z, 'sizeMm': [2*half_x, 2*half_y],
                         'baseColorSRGB': list(BOARD_COLOR_SRGB), 'roughness': BOARD_ROUGHNESS,
                         'minimumGapMm': BOARD_MINIMUM_GAP_MM},
    }


def read_png_rgb(path, width, height):
    with path.open('rb') as handle:
        header = handle.read(29)
    if header[:8] != b'\x89PNG\r\n\x1a\n' or header[12:16] != b'IHDR':
        raise RuntimeError('Preview output is not PNG')
    png_width, png_height, depth, color = struct.unpack('>IIBB', header[16:26])
    if (png_width, png_height, depth, color) != (width, height, 8, 2):
        raise RuntimeError(f'Expected RGB8 PNG {width}x{height}; got {png_width}x{png_height}, depth={depth}, color={color}')
    image = bpy.data.images.load(str(path), check_existing=False)
    try:
        # Read encoded byte values, not scene-linear light. 255 remains 255
        # regardless of Standard's exposure or the sRGB transfer function.
        image.colorspace_settings.name = 'Non-Color'
        image.reload()
        pixels = np.empty(width*height*4, dtype=np.float32)
        image.pixels.foreach_get(pixels)
        rgb = np.rint(np.clip(pixels.reshape(-1, 4)[:, :3], 0, 1)*255).astype(np.uint8)
        return rgb.reshape(height, width, 3)
    finally:
        bpy.data.images.remove(image)


def png_clipping(rgb):
    pixels = rgb.reshape(-1, 3)
    clipped = pixels == 255
    count = int(np.count_nonzero(np.any(clipped, axis=1)))
    return {'pixelCount': len(pixels), 'anyRGBChannel255PixelCount': count,
            'anyRGBChannel255PixelRatio': count/len(pixels),
            'perChannel255PixelRatioRGB': np.mean(clipped, axis=0).tolist(),
            'measurement': 'saved RGB8 PNG reloaded as Non-Color; normalized bytes rounded back to uint8; equality to 255'}


def calibration_targets(data):
    targets, seen = [], set()
    for yarn in data['yarns']:
        yarn_id = yarn['yarnId']
        if yarn_id in seen:
            continue
        seen.add(yarn_id)
        params = yarn['materialParameters']
        source = 'averageColor' if params.get('files', {}).get('baseColor') else 'fallbackColor'
        color = params[source]
        if len(color) != 3 or not all(math.isfinite(c) and 0 <= c <= 1 for c in color):
            raise ValueError(f'Invalid calibration sRGB color for yarn {yarn_id}')
        targets.append({'yarnId': yarn_id, 'colorSource': f'materialParameters.{source}',
                        'targetSRGB': list(color), 'targetRGB': [math.floor(255*c+.5) for c in color]})
    return targets


def measure_swatch(rgb, target):
    height, width = rgb.shape[:2]
    left, bottom = math.ceil(width*CALIBRATION_EDGE_FRACTION), math.ceil(height*CALIBRATION_EDGE_FRACTION)
    right, top = width-left, height-bottom
    if right <= left or top <= bottom:
        raise ValueError('Calibration image is too small for the central crop')
    central = rgb[bottom:top, left:right]
    measured = np.mean(central, axis=(0, 1), dtype=np.float64)
    difference = measured-np.asarray(target['targetRGB'])
    maximum = float(np.max(np.abs(difference)))
    return {**target, 'measuredRGB': measured.tolist(), 'differenceRGB': difference.tolist(),
            'absoluteDifferenceRGB': np.abs(difference).tolist(), 'maxAbsoluteDifference': maximum,
            'withinTolerance': maximum <= CALIBRATION_TOLERANCE,
            'sampledPixelCount': int(central.shape[0]*central.shape[1]),
            'sampleBoundsPixelsBottomLeft': [left, bottom, right, top]}


def board_first_hit_mask(scene, board, width, height):
    # Cycles object-index passes do not define a center-ray geometric predicate.
    # Reuse each source mesh's BVH, culling only by conservative projected AABBs.
    # scene.ray_cast walks every object per ray (thousands of periodic instances).
    # Here a hole is a board hit with no yarn hit between the camera and board.
    bpy.context.view_layer.update()
    depsgraph = bpy.context.evaluated_depsgraph_get()
    camera = scene.camera
    frame = camera.data.view_frame(scene=scene)
    xmin, xmax = min(v.x for v in frame), max(v.x for v in frame)
    ymin, ymax = min(v.y for v in frame), max(v.y for v in frame)
    view = (xmin, xmax, ymin, ymax, frame[0].z)
    origins, directions = camera_pixel_rays(width, height, view, np.asarray(camera.matrix_world),
                                           camera.data.type == 'ORTHO')
    board_bounds = np.array([board.matrix_world @ Vector(v) for v in board.bound_box])
    board_min, board_max = board_bounds.min(axis=0), board_bounds.max(axis=0)
    distances = (board_min[2]-origins[:, 2])/directions[:, 2]
    board_points = origins+distances[:, None]*directions
    mask = ((distances >= camera.data.clip_start) & (distances <= camera.data.clip_end) &
            (board_points[:, 0] >= board_min[0]) & (board_points[:, 0] <= board_max[0]) &
            (board_points[:, 1] >= board_min[1]) & (board_points[:, 1] <= board_max[1])).reshape(height, width)
    camera_inverse = camera.matrix_world.inverted()
    trees = {}
    objects = [obj for obj in scene.objects if obj.type == 'MESH' and obj != board and not obj.hide_render]
    tested_rays = 0
    for index, obj in enumerate(objects):
        camera_matrix = camera_inverse @ obj.matrix_world
        bounds = np.array([camera_matrix @ Vector(v) for v in obj.bound_box])
        left, bottom, right, top = projected_pixel_bounds(bounds, view, width, height,
                                                        camera.data.type == 'ORTHO')
        if right <= left or top <= bottom:
            continue
        rows, columns = np.nonzero(mask[bottom:top, left:right])
        if not len(rows):
            continue
        pixels = (rows+bottom)*width+columns+left
        key = obj.data.as_pointer()
        if key not in trees:
            trees[key] = BVHTree.FromObject(obj, depsgraph)
        tree = trees[key]
        matrix = np.asarray(obj.matrix_world, dtype=np.float64)
        rotation, translation = matrix[:3, :3], matrix[:3, 3]
        # make_fabric uses translation and rotation only, so ray distances stay
        # in scene millimetres. Do not silently accept scaled geometry here.
        if not np.allclose(rotation.T @ rotation, np.eye(3), rtol=0, atol=1e-6):
            raise ValueError('Hole measurement requires rigid fabric instances')
        local_origins = (origins[pixels]-translation) @ rotation
        local_directions = directions[pixels] @ rotation
        for pixel, origin, direction in zip(pixels, local_origins, local_directions):
            _, _, triangle, _ = tree.ray_cast(Vector(origin), Vector(direction), float(distances[pixel]))
            if triangle is not None:
                mask.flat[pixel] = False
        tested_rays += len(pixels)
        if (index+1) % 100 == 0:
            print(f'FT3_PREVIEW_HOLE_RAYS instances={index+1}/{len(objects)} rays={tested_rays}', flush=True)
    print(f'FT3_PREVIEW_HOLE_RAYS_COMPLETE holes={np.count_nonzero(mask)} rays={tested_rays}', flush=True)
    return mask


def camera_pixel_rays(width, height, view, matrix, orthographic):
    xmin, xmax, ymin, ymax, z = view
    x, y = np.meshgrid(xmin+(np.arange(width)+.5)*(xmax-xmin)/width,
                       ymin+(np.arange(height)+.5)*(ymax-ymin)/height)
    rotation, translation = matrix[:3, :3], matrix[:3, 3]
    if orthographic:
        origins = np.column_stack((x.ravel(), y.ravel(), np.zeros(width*height))) @ rotation.T+translation
        directions = np.tile(rotation @ np.array([0., 0., -1.]), (width*height, 1))
    else:
        origins = np.tile(translation, (width*height, 1))
        directions = np.column_stack((x.ravel(), y.ravel(), np.full(width*height, z))) @ rotation.T
    directions /= np.linalg.norm(directions, axis=1)[:, None]
    return origins, directions


def projected_pixel_bounds(bounds, view, width, height, orthographic):
    xmin, xmax, ymin, ymax, z = view
    if not orthographic and np.any(bounds[:, 2] >= 0):
        return 0, 0, width, height
    xy = bounds[:, :2] if orthographic else bounds[:, :2]*(z/bounds[:, 2, None])
    low, high = xy.min(axis=0), xy.max(axis=0)
    # An extra pixel is conservative against float32 camera/mesh arithmetic.
    left = max(0, math.floor((low[0]-xmin)/(xmax-xmin)*width)-1)
    right = min(width, math.ceil((high[0]-xmin)/(xmax-xmin)*width)+1)
    bottom = max(0, math.floor((low[1]-ymin)/(ymax-ymin)*height)-1)
    top = min(height, math.ceil((high[1]-ymin)/(ymax-ymin)*height)+1)
    return left, bottom, right, top


def measure_hole_brightness(fabric_rgb, board_rgb, mask):
    count = int(np.count_nonzero(mask))
    hole = float(np.mean(fabric_rgb[mask] @ np.asarray(LUMINANCE_WEIGHTS))) if count else None
    board = float(np.mean(board_rgb[mask] @ np.asarray(LUMINANCE_WEIGHTS))) if count else None
    return {'holePixelCount': count, 'holePixelRatio': count/mask.size,
            'holeMeanLuminance': hole, 'boardMeanLuminance': board,
            'holeToBoardLuminanceRatio': hole/board if board and board > 0 else None,
            'luminanceWeightsRGB': list(LUMINANCE_WEIGHTS), 'luminanceUnit': 'sRGB encoded levels (0-255)',
            'measurement': 'pixel-center camera rays whose first evaluated-scene hit is the backing board; compare saved fabric and yarn-hidden board-only PNGs at exactly those pixels; same camera, lights and exposure',
            'unavailableReason': 'no pixel-center ray first hits the backing board' if not count else
                                 ('board mean luminance is zero' if board == 0 else None)}


def render_rgb(scene, path, width, height):
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)
    return read_png_rgb(path, width, height)


def measure_board(scene, board, fabric_rgb, temporary_dir, width, height):
    mask = board_first_hit_mask(scene, board, width, height)
    hidden = [(obj, obj.hide_render) for obj in scene.objects if obj.type == 'MESH' and obj != board]
    try:
        for obj, _ in hidden:
            obj.hide_render = True
        board_rgb = render_rgb(scene, temporary_dir/'board.png', width, height)
        return measure_hole_brightness(fabric_rgb, board_rgb, mask)
    finally:
        for obj, was_hidden in hidden:
            obj.hide_render = was_hidden


def calibrate_swatches(scene, data, temporary_dir):
    targets = calibration_targets(data)
    camera = scene.camera
    old_camera = (camera.matrix_world.copy(), camera.data.type, camera.data.ortho_scale)
    resolution = (scene.render.resolution_x, scene.render.resolution_y)
    hidden = [(obj, obj.hide_render) for obj in scene.objects if obj.type == 'MESH']
    mesh = bpy.data.meshes.new('CalibrationSwatch')
    mesh.from_pydata([(-1, -1, 0), (1, -1, 0), (1, 1, 0), (-1, 1, 0)], [], [(0, 1, 2, 3)])
    mesh.update()
    swatch = bpy.data.objects.new('CalibrationSwatch', mesh)
    normal = Vector(KEY_DIRECTION_TO_SOURCE).normalized()
    swatch.rotation_euler = normal.to_track_quat('Z', 'Y').to_euler()
    scene.collection.objects.link(swatch)
    material = bpy.data.materials.new('CalibrationMatteReference')
    material.use_nodes = True
    bsdf = material.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Roughness'].default_value = CALIBRATION_ROUGHNESS
    bsdf.inputs['Specular IOR Level'].default_value = CALIBRATION_SPECULAR_IOR_LEVEL
    mesh.materials.append(material)
    results = []
    try:
        for obj, _ in hidden:
            obj.hide_render = True
        camera.location = normal*4
        point_at(camera)
        camera.data.type = 'ORTHO'
        camera.data.ortho_scale = 2
        scene.render.resolution_x = scene.render.resolution_y = CALIBRATION_IMAGE_SIZE
        for target in targets:
            bsdf.inputs['Base Color'].default_value = (*baker.linear_rgb(target['targetSRGB']), 1)
            rgb = render_rgb(scene, temporary_dir/'swatch.png', CALIBRATION_IMAGE_SIZE, CALIBRATION_IMAGE_SIZE)
            results.append(measure_swatch(rgb, target))
    finally:
        for obj, was_hidden in hidden:
            obj.hide_render = was_hidden
        camera.matrix_world, camera.data.type, camera.data.ortho_scale = old_camera
        scene.render.resolution_x, scene.render.resolution_y = resolution
        bpy.data.objects.remove(swatch, do_unlink=True)
        bpy.data.meshes.remove(mesh)
        bpy.data.materials.remove(material)
    return {'yarns': results, 'withinTolerance': all(row['withinTolerance'] for row in results),
            'maximumAllowedChannelDifference': CALIBRATION_TOLERANCE,
            'width': CALIBRATION_IMAGE_SIZE, 'height': CALIBRATION_IMAGE_SIZE,
            'excludedEdgeFraction': CALIBRATION_EDGE_FRACTION,
            'planeNormal': list(normal), 'roughness': CALIBRATION_ROUGHNESS,
            'specularIORLevel': CALIBRATION_SPECULAR_IOR_LEVEL, 'normalMap': None,
            'materialPrinciple': 'matte Principled reference; specular reflection disabled to measure base-color reflectance, not additive white highlights; no emission',
            'measurement': 'each assigned yarn once; same scene lighting and exposure; saved RGB8 PNG reloaded as Non-Color; central region excludes at least 10% on all four edges; target channels floor(255*sRGB+0.5)'}


def main():
    started = time.perf_counter()
    args = parse_args()
    if bpy.app.version < (4, 2, 0):
        raise RuntimeError('Blender >= 4.2 required')
    data, structure_hash, source_min, source_max = read_structure(args.input_dir)
    input_seconds = time.perf_counter()-started
    args.output_dir.mkdir(parents=True, exist_ok=True)
    prefix = 'calibration' if args.calibrate else 'preview'
    name = f'{prefix}_{args.view}_{args.size_mm:g}mm_{args.face}'
    png_path, metadata_path = args.output_dir/f'{name}.png', args.output_dir/f'{name}.json'
    scene_started = time.perf_counter()
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = args.samples
    scene.cycles.seed = 0
    scene.cycles.use_denoising = True
    scene.cycles.use_adaptive_sampling = False
    # Do not use baker.setup_scene: its zero-bounce AOV bake is not a lit preview.
    # Leave all bounce counts at --factory-startup defaults.
    device = baker.configure_device(scene, args.device)
    scene.render.resolution_x = args.width
    scene.render.resolution_y = args.height
    scene.render.resolution_percentage = 100
    scene.render.pixel_aspect_x = 1
    scene.render.pixel_aspect_y = 1
    scene.render.film_transparent = False
    scene.render.use_persistent_data = False
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGB'
    scene.render.image_settings.color_depth = '8'
    scene.render.image_settings.compression = 30
    scene.render.filepath = str(png_path)
    scene.display_settings.display_device = 'sRGB'
    scene.view_settings.view_transform = 'Standard'
    scene.view_settings.look = 'None'
    scene.view_settings.exposure = EXPOSURE_EV
    scene.view_settings.gamma = 1
    z_limit = float(max(abs(source_min[2]), abs(source_max[2])))
    _, camera_meta = camera_and_footprint(scene, args, z_limit)
    fabric_meta = make_fabric(scene, data, args, source_min, source_max, camera_meta)
    board, lighting = lighting_and_board(scene, args, fabric_meta, z_limit,
                                         max(y['diameterMm'] for y in data['yarns']))
    bpy.context.view_layer.update()
    build_seconds = time.perf_counter()-scene_started
    bounce_keys = ('max_bounces', 'diffuse_bounces', 'glossy_bounces', 'transmission_bounces',
                   'volume_bounces', 'transparent_max_bounces')
    metadata = {
        'format': 'knitscape-fabric-calibration' if args.calibrate else 'knitscape-fabric-preview',
        'version': 1, 'status': 'scene-ready',
        'structureSha256': structure_hash, 'structurePath': str(args.input_dir/'structure.json'),
        'source': data.get('source'), 'sourceGeometryMetadata': data.get('geometryMetadata'),
        'units': 'mm', 'sceneCoordinateConvention': 'one Blender coordinate unit holds one exported millimetre, as in BL-0',
        'view': args.view, 'sizeMm': args.size_mm, 'face': args.face,
        'width': args.width, 'height': args.height, 'samples': args.samples,
        'blenderVersion': bpy.app.version_string, 'device': device,
        'engine': 'CYCLES', 'seed': 0, 'denoising': True, 'adaptiveSampling': False,
        'bounceSettings': {key: getattr(scene.cycles, key) for key in bounce_keys},
        'bounceSettingsSource': 'unchanged Blender factory-startup defaults',
        'colorManagement': {'viewTransform': 'Standard', 'look': 'None', 'displayDevice': 'sRGB',
                            'exposureEV': EXPOSURE_EV, 'gamma': 1, 'policy': 'fixed exposure for all views and faces'},
        'outputEncoding': '8-bit sRGB RGB PNG', 'outputFile': None if args.calibrate else png_path.name,
        'camera': camera_meta, 'fabric': fabric_meta, 'lighting': lighting,
        'materialTransparency': 'Unchanged baker.material_nodes: PNG alpha mixes base colors only; no translucent spandex shader',
        'backUV': 'V -> 2-coreMin-coreMax-V on shared mesh, as in baker.render_face' if args.face == 'technicalBack' else 'unchanged baker.sweep ScanUV',
        'timing': {'inputSeconds': input_seconds, 'sceneBuildSeconds': build_seconds},
        'peakProcessMemoryBytes': baker.memory_peak_bytes(),
        'memoryMeasurement': 'OS process peak resident working set; includes Blender, meshes, render buffers; excludes dedicated GPU VRAM',
        'memoryLimitBytes': MEMORY_LIMIT_BYTES,
    }
    if 'appearance' in data:
        metadata['appearance'] = data['appearance']
        if any('hairVertices' in row for row in fabric_meta['meshes']):
            metadata['materialTransparency'] = 'Opaque cores; separate Principled hair strips use scan alpha'
    metadata_path.write_text(json.dumps(metadata, indent=2, ensure_ascii=False), encoding='utf8')
    print(f'FT3_PREVIEW_SCENE_COMPLETE seconds={build_seconds:.3f} '
          f'uniqueVertices={fabric_meta["totalUniqueVertices"]} instances={fabric_meta["totalInstances"]} '
          f'memory={baker.memory_peak_bytes()}', flush=True)
    with tempfile.TemporaryDirectory(prefix='.ft3-measurement-', dir=args.output_dir) as temporary:
        temporary_dir = Path(temporary)
        render_started = time.perf_counter()
        rendered_path = temporary_dir/'fabric.png' if args.calibrate else png_path
        fabric_rgb = render_rgb(scene, rendered_path, args.width, args.height)
        metadata['timing']['renderSeconds'] = time.perf_counter()-render_started
        output_started = time.perf_counter()
        metadata['clipping'] = png_clipping(fabric_rgb)
        metadata['timing']['outputCheckSeconds'] = time.perf_counter()-output_started
        measurement_started = time.perf_counter()
        metadata['holeMeasurement'] = measure_board(scene, board, fabric_rgb, temporary_dir,
                                                    args.width, args.height)
        metadata['timing']['holeMeasurementSeconds'] = time.perf_counter()-measurement_started
        if args.calibrate:
            calibration_started = time.perf_counter()
            metadata['calibration'] = calibrate_swatches(scene, data, temporary_dir)
            metadata['timing']['calibrationSeconds'] = time.perf_counter()-calibration_started
    metadata['timing']['totalScriptSeconds'] = time.perf_counter()-started
    peak = baker.memory_peak_bytes()
    metadata['peakProcessMemoryBytes'] = peak
    metadata['peakProcessMemoryGiB'] = peak/1024**3 if peak is not None else None
    metadata['memoryWithinLimit'] = peak <= MEMORY_LIMIT_BYTES if peak is not None else None
    metadata['status'] = 'memory-limit-exceeded' if peak is not None and peak > MEMORY_LIMIT_BYTES else 'complete'
    metadata_path.write_text(json.dumps(metadata, indent=2, ensure_ascii=False), encoding='utf8')
    print(('FT3_CALIBRATION_COMPLETE ' if args.calibrate else 'FT3_PREVIEW_COMPLETE ')+str(metadata_path), flush=True)


if __name__ == '__main__':
    main()
