"""FT-3-1a: one lit fabric preview from the existing BL-0 structure export.

blender -b --factory-startup --python-exit-code 1 -P this_file.py --
  --in export_dir --out output_dir --view oblique --size-mm 10
  --face technicalFace [--width 1600 --height 1200 --samples 128 --device GPU]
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
import time

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))

import bpy
import numpy as np
from mathutils import Vector

import bake_knit_texture as baker


EXPOSURE_EV = -0.5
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
        minimum = np.minimum(minimum, points.min(axis=0)-diameter/2)
        maximum = np.maximum(maximum, points.max(axis=0)+diameter/2)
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
        vertices, faces, uvs, segments = baker.sweep(yarn, W, baker.RADIAL, 0, 0)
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
        for py in range(-ky, ky+1):
            for px in range(-kx, kx+1):
                obj = bpy.data.objects.new(f"{yarn['id']}:x{px}:y{py}", mesh)
                obj.location = (sign*(px*W-center[0]), py*H-center[1], 0)
                if sign == -1:
                    obj.rotation_euler.y = math.pi
                scene.collection.objects.link(obj)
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
        'sharedMeshCount': len(mesh_reports),
        'totalInstances': sum(row['instanceCount'] for row in mesh_reports),
        'totalUniqueVertices': sum(row['verticesPerSharedMesh'] for row in mesh_reports),
        'radialSegments': baker.RADIAL, 'maximumCenterlineDeviationMm': 0,
        'centerlineDeviationBasis': 'all original exported samples retained; same piecewise-linear segments; no interpolation or decimation',
        'quarterPixelToleranceMm': camera_meta['conservativeMinimumPixelPitchMm']/4,
        'meshes': mesh_reports,
    }


def lighting_and_board(scene, args, fabric_meta, z_limit, max_diameter):
    light_reports = []
    size = args.size_mm
    for name, position, power, width in (
            ('SoftKey', (-.4, -.4, 1.3), 1600., 1.1),
            ('LowSide', (.9, .2, .3), 250., .55)):
        light_data = bpy.data.lights.new(name, 'AREA')
        light_data.shape = 'DISK'
        light_data.energy = power*(size/10)**2
        light_data.size = width*size
        light_data.color = (1, 1, 1)
        light = bpy.data.objects.new(name, light_data)
        light.location = tuple(component*size for component in position)
        point_at(light)
        scene.collection.objects.link(light)
        direction = (-light.location).normalized()
        light_reports.append({
            'name': name, 'type': 'AREA', 'shape': light_data.shape,
            'positionMm': list(light.location), 'targetMm': [0, 0, 0],
            'direction': list(direction), 'energyWattsBlender': light_data.energy,
            'sizeMm': light_data.size, 'colorLinearRGB': list(light_data.color),
            'powerAt10mmViewWattsBlender': power,
        })
    bounds = np.maximum(np.abs(fabric_meta['actualMeshBoundsMinMm']),
                        np.abs(fabric_meta['actualMeshBoundsMaxMm']))
    half_x, half_y = 2*bounds[0]+size, 2*bounds[1]+size
    z = -z_limit-max(.25, max_diameter)
    mesh = bpy.data.meshes.new('LightGrayBacking')
    mesh.from_pydata([(-half_x, -half_y, z), (half_x, -half_y, z),
                      (half_x, half_y, z), (-half_x, half_y, z)], [], [(0, 1, 2, 3)])
    mesh.update()
    board = bpy.data.objects.new('LightGrayBacking', mesh)
    scene.collection.objects.link(board)
    material = bpy.data.materials.new('LightGrayBacking')
    material.use_nodes = True
    bsdf = material.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = (*baker.linear_rgb([.72]*3), 1)
    bsdf.inputs['Roughness'].default_value = .85
    mesh.materials.append(material)
    scene.world.use_nodes = True
    background = scene.world.node_tree.nodes.get('Background')
    background.inputs['Color'].default_value = (0, 0, 0, 1)
    background.inputs['Strength'].default_value = 0
    return {
        'lights': light_reports, 'worldBackgroundLinearRGB': [0, 0, 0], 'worldStrength': 0,
        'powerScaling': 'energy scales with size-mm squared; coordinates and area-light sizes scale with size-mm',
        'provenance': {'source': 'FT-3-1a presentation lighting', 'confidence': 'ASSUMPTION',
                       'applicableState': 'appearance only; not measured material properties'},
        'backingBoard': {'zMm': z, 'sizeMm': [2*half_x, 2*half_y],
                         'baseColorSRGB': [.72]*3, 'roughness': .85},
    }


def png_clipping(path, width, height):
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
        clipped = rgb == 255
        count = int(np.count_nonzero(np.any(clipped, axis=1)))
        return {'pixelCount': width*height, 'anyRGBChannel255PixelCount': count,
                'anyRGBChannel255PixelRatio': count/(width*height),
                'perChannel255PixelRatioRGB': np.mean(clipped, axis=0).tolist(),
                'measurement': 'saved RGB8 PNG reloaded as Non-Color; normalized bytes rounded back to uint8; equality to 255'}
    finally:
        bpy.data.images.remove(image)


def main():
    started = time.perf_counter()
    args = parse_args()
    if bpy.app.version < (4, 2, 0):
        raise RuntimeError('Blender >= 4.2 required')
    data, structure_hash, source_min, source_max = read_structure(args.input_dir)
    input_seconds = time.perf_counter()-started
    args.output_dir.mkdir(parents=True, exist_ok=True)
    name = f'preview_{args.view}_{args.size_mm:g}mm_{args.face}'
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
    lighting = lighting_and_board(scene, args, fabric_meta, z_limit,
                                  max(y['diameterMm'] for y in data['yarns']))
    bpy.context.view_layer.update()
    build_seconds = time.perf_counter()-scene_started
    bounce_keys = ('max_bounces', 'diffuse_bounces', 'glossy_bounces', 'transmission_bounces',
                   'volume_bounces', 'transparent_max_bounces')
    metadata = {
        'format': 'knitscape-fabric-preview', 'version': 1, 'status': 'scene-ready',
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
        'outputEncoding': '8-bit sRGB RGB PNG', 'outputFile': png_path.name,
        'camera': camera_meta, 'fabric': fabric_meta, 'lighting': lighting,
        'materialTransparency': 'Unchanged baker.material_nodes: PNG alpha mixes base colors only; no translucent spandex shader',
        'backUV': 'V -> 2-coreMin-coreMax-V on shared mesh, as in baker.render_face' if args.face == 'technicalBack' else 'unchanged baker.sweep ScanUV',
        'timing': {'inputSeconds': input_seconds, 'sceneBuildSeconds': build_seconds},
        'peakProcessMemoryBytes': baker.memory_peak_bytes(),
        'memoryMeasurement': 'OS process peak resident working set; includes Blender, meshes, render buffers; excludes dedicated GPU VRAM',
        'memoryLimitBytes': MEMORY_LIMIT_BYTES,
    }
    metadata_path.write_text(json.dumps(metadata, indent=2, ensure_ascii=False), encoding='utf8')
    print(f'FT3_PREVIEW_SCENE_COMPLETE seconds={build_seconds:.3f} '
          f'uniqueVertices={fabric_meta["totalUniqueVertices"]} instances={fabric_meta["totalInstances"]} '
          f'memory={baker.memory_peak_bytes()}', flush=True)
    render_started = time.perf_counter()
    bpy.ops.render.render(write_still=True)
    metadata['timing']['renderSeconds'] = time.perf_counter()-render_started
    output_started = time.perf_counter()
    metadata['clipping'] = png_clipping(png_path, args.width, args.height)
    metadata['timing']['outputCheckSeconds'] = time.perf_counter()-output_started
    metadata['timing']['totalScriptSeconds'] = time.perf_counter()-started
    peak = baker.memory_peak_bytes()
    metadata['peakProcessMemoryBytes'] = peak
    metadata['peakProcessMemoryGiB'] = peak/1024**3 if peak is not None else None
    metadata['memoryWithinLimit'] = peak <= MEMORY_LIMIT_BYTES if peak is not None else None
    metadata['status'] = 'memory-limit-exceeded' if peak is not None and peak > MEMORY_LIMIT_BYTES else 'complete'
    metadata_path.write_text(json.dumps(metadata, indent=2, ensure_ascii=False), encoding='utf8')
    print('FT3_PREVIEW_COMPLETE '+str(metadata_path), flush=True)


if __name__ == '__main__':
    main()
