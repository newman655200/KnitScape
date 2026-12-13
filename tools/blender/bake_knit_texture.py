"""BL-0: exact exported centerline samples -> Cycles orthographic material maps.

Run with Blender >= 4.2, --background --factory-startup --python-exit-code 1
--python this_file.py -- --in exported_folder --out output_folder.
Only Blender's bundled Python, numpy, bpy and the standard library are used.
"""
import argparse
import ctypes
import hashlib
import json
import math
import os
from pathlib import Path
import platform
import struct
import sys
import time
import zlib

import bpy
import numpy as np
from mathutils import Vector

MAPS = ('baseColor', 'normal', 'normalDirectX', 'height', 'roughness', 'ao',
        'opacity', 'yarnId', 'classId')
RADIAL = 16


def write_png(path, pixels, bits=8, srgb=False):
    """Encode data directly: no display transform on normals, heights or IDs."""
    pixels = np.asarray(pixels)
    height, width = pixels.shape[:2]
    channels = 1 if pixels.ndim == 2 else pixels.shape[2]
    color_type = {1: 0, 3: 2, 4: 6}[channels]
    data = pixels.astype('>u2' if bits == 16 else np.uint8).tobytes()
    stride = width * channels * (bits // 8)
    scan = b''.join(b'\0' + data[row*stride:(row+1)*stride] for row in range(height))
    def chunk(kind, payload):
        return struct.pack('>I', len(payload)) + kind + payload + struct.pack('>I', zlib.crc32(kind+payload))
    png = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', width, height, bits, color_type, 0, 0, 0))
    if srgb:
        png += chunk(b'sRGB', b'\0')
    png += chunk(b'IDAT', zlib.compress(scan, 6)) + chunk(b'IEND', b'')
    Path(path).write_bytes(png)


def memory_peak_bytes():
    if os.name == 'nt':
        from ctypes import wintypes
        class Counters(ctypes.Structure):
            _fields_ = [('cb', wintypes.DWORD), ('PageFaultCount', wintypes.DWORD)] + [
                (name, ctypes.c_size_t) for name in ('PeakWorkingSetSize', 'WorkingSetSize',
                'QuotaPeakPagedPoolUsage', 'QuotaPagedPoolUsage', 'QuotaPeakNonPagedPoolUsage',
                'QuotaNonPagedPoolUsage', 'PagefileUsage', 'PeakPagefileUsage')]
        counters = Counters(); counters.cb = ctypes.sizeof(counters)
        process = ctypes.windll.kernel32.GetCurrentProcess
        process.restype = wintypes.HANDLE
        query = ctypes.windll.psapi.GetProcessMemoryInfo
        query.argtypes = (wintypes.HANDLE, ctypes.POINTER(Counters), wintypes.DWORD)
        if query(process(), ctypes.byref(counters), counters.cb):
            return counters.PeakWorkingSetSize
        return None
    import resource
    value = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss
    return value if sys.platform == 'darwin' else value * 1024


def section_scales(data, yarn):
    appearance = data.get('appearance', {})
    if yarn.get('role') == 'main' and 'coreWidth' in appearance:
        return appearance['coreWidth'], appearance['coreThickness']
    return 1., 1.


def outer_radius(data, yarn):
    width, _ = section_scales(data, yarn)
    return yarn['diameterMm']/2 * width * yarn['materialParameters'].get('hairRho', 1.)


def ring_frames(yarn, W, first_period, last_period):
    """Identical periodic samples, local axes and scan U for the tube and both strips."""
    samples = yarn['samples']
    points, tangents, arcs = samples['points'], samples['tangents'], samples['arcLengths']
    count = len(points)-1
    repeat = yarn['materialParameters']['adjustedRepeatLengthMm']
    ring_sources = []
    for period in range(first_period, last_period+1):
        for index in range(count):
            ring_sources.append((period, index))
    ring_sources.append((last_period, count))
    for period, index in ring_sources:
        p = Vector(points[index]) + Vector((period*W, 0, 0))
        tangent = Vector(tangents[index]).normalized()
        transverse = Vector((tangent.y, -tangent.x, 0))
        if transverse.length < 1e-12:
            transverse = Vector((1, 0, 0))
        transverse.normalize()
        front = transverse.cross(tangent).normalized()
        arc = arcs[index] + period*yarn['lengthMm']
        yield (period, index), p, transverse, front, arc/repeat


def sweep(yarn, W, radial, first_period, last_period, *, width_scale=1., thickness_scale=1.):
    """Continuous open tube, including each shared periodic endpoint only once."""
    radius = yarn['diameterMm']/2
    cmin, cmax = yarn['materialParameters']['coreBand']
    vertices, uvs, ring_sources = [], [], []
    for source, p, transverse, front, u in ring_frames(yarn, W, first_period, last_period):
        ring_sources.append(source)
        for side in range(radial):
            angle = 2*math.pi*side/radial
            vertices.append(tuple(p + radius*(width_scale*math.cos(angle)*transverse +
                                               thickness_scale*math.sin(angle)*front)))
            uvs.append((u, 1-(cmin+cmax)/2-(cmax-cmin)*math.cos(angle)/2))
    faces = []
    segments = []
    for ring in range(len(ring_sources)-1):
        period, index = ring_sources[ring]
        # Each polygon has the source segment index available to center-ray labels.
        segments.append((period, index))
        for side in range(radial):
            next_side = (side+1) % radial
            # Sweep direction x cross cross-section derivative gives outward normal.
            faces.append((ring*radial+side, (ring+1)*radial+side,
                          (ring+1)*radial+next_side, ring*radial+next_side))
    return vertices, faces, uvs, segments


def hair_ribbon(yarn, W, first_period, last_period, width_scale=1.):
    params = yarn['materialParameters']
    cmin, cmax = params['coreBand']
    rho = params['hairRho']
    a = yarn['diameterMm']/2 * width_scale
    vertices, faces, uvs = [], [], []
    for _, p, transverse, _, u in ring_frames(yarn, W, first_period, last_period):
        start = len(vertices)
        for offset in (-rho, -1., 1., rho):
            vertices.append(tuple(p + (a*offset)*transverse))
            # offset = cos(angle) at the seam. Keep sweep's existing V direction.
            uvs.append((u, 1-(cmin+cmax)/2-(cmax-cmin)*offset/2))
        if start:
            for i in (start, start+2):
                faces.append((i-4, i-3, i+1, i))
    return vertices, faces, uvs


def linear_rgb(color):
    return [c/12.92 if c <= .04045 else ((c+.055)/1.055)**2.4 for c in color]


LUMA = (.2126, .7152, .0722)


def average_luminance(params):
    return sum(weight*c for weight, c in zip(LUMA, linear_rgb(params['averageColor'])))


def tint_nodes(node, links, params, color):
    if 'tintColor' not in params or average_luminance(params) < 1e-4:
        return color
    luminance = node('ShaderNodeVectorMath')
    luminance.operation = 'DOT_PRODUCT'
    links.new(color, luminance.inputs[0])
    luminance.inputs[1].default_value = LUMA
    ratio = node('ShaderNodeMath')
    ratio.operation = 'DIVIDE'
    links.new(luminance.outputs['Value'], ratio.inputs[0])
    ratio.inputs[1].default_value = average_luminance(params)
    clamp = node('ShaderNodeClamp')
    clamp.inputs['Max'].default_value = 4.
    links.new(ratio.outputs[0], clamp.inputs['Value'])
    scale = node('ShaderNodeVectorMath')
    scale.operation = 'SCALE'
    scale.inputs[0].default_value = linear_rgb(params['tintColor'])
    links.new(clamp.outputs[0], scale.inputs['Scale'])
    limit = node('ShaderNodeVectorMath')
    limit.operation = 'MINIMUM'
    limit.inputs[1].default_value = (1, 1, 1)
    links.new(scale.outputs[0], limit.inputs[0])
    return limit.outputs[0]


def hair_alpha(node, links, uv, tex, params):
    # Repeat along the yarn. Clamp V inside the end texels so linear filtering
    # cannot wrap to the opposite edge. Mask the original V for asymmetric bands.
    xyz = node('ShaderNodeSeparateXYZ')
    links.new(uv, xyz.inputs[0])
    v = xyz.outputs['Y']
    edge = .5/tex.image.size[1]
    clamp = node('ShaderNodeClamp')
    clamp.inputs['Min'].default_value = edge
    clamp.inputs['Max'].default_value = 1-edge
    links.new(v, clamp.inputs['Value'])
    coords = node('ShaderNodeCombineXYZ')
    links.new(xyz.outputs['X'], coords.inputs['X'])
    links.new(clamp.outputs[0], coords.inputs['Y'])
    links.new(coords.outputs[0], tex.inputs['Vector'])
    hmin, hmax = params['hairBand']
    alpha = tex.outputs['Alpha']
    for op, bound in (('LESS_THAN', 1-hmax), ('GREATER_THAN', 1-hmin)):
        outside = node('ShaderNodeMath')
        outside.operation = op
        links.new(v, outside.inputs[0])
        outside.inputs[1].default_value = bound
        mask = node('ShaderNodeMath')
        mask.operation = 'SUBTRACT'
        mask.use_clamp = True
        links.new(alpha, mask.inputs[0])
        links.new(outside.outputs[0], mask.inputs[1])
        alpha = mask.outputs[0]
    return alpha


def material_nodes(yarn, input_dir, max_diameter, zrange, *, hair=False, preview=False):
    params = yarn['materialParameters']
    material = bpy.data.materials.new(('Hair ' if hair else '') + yarn['id']); material.use_nodes = True
    tree = material.node_tree; tree.nodes.clear()
    nodes, links = tree.nodes, tree.links
    def node(kind, name=None):
        n = nodes.new(kind)
        if name: n.name = name
        return n
    uv = node('ShaderNodeUVMap'); uv.uv_map = 'ScanUV'
    uv_scale = node('ShaderNodeVectorMath', 'face_uv_scale'); uv_scale.operation = 'MULTIPLY'
    uv_scale.inputs[1].default_value = (1, 1, 1); links.new(uv.outputs['UV'], uv_scale.inputs[0])
    uv_add = node('ShaderNodeVectorMath', 'face_uv_add'); uv_add.operation = 'ADD'
    links.new(uv_scale.outputs['Vector'], uv_add.inputs[0])
    def texture(key):
        filename = params.get('files', {}).get(key)
        if not filename: return None
        image = bpy.data.images.load(str(input_dir/filename), check_existing=True)
        image.colorspace_settings.name = 'sRGB' if key == 'baseColor' else 'Non-Color'
        tex = node('ShaderNodeTexImage'); tex.image = image
        tex.interpolation = 'Linear'; tex.extension = 'REPEAT'
        links.new(uv_add.outputs['Vector'], tex.inputs['Vector'])
        return tex
    if hair:
        base = texture('baseColor')
        color = tint_nodes(node, links, params, base.outputs['Color'])
        alpha = hair_alpha(node, links, uv_add.outputs['Vector'], base, params)
        output = node('ShaderNodeOutputMaterial')
        if preview:
            surface = node('ShaderNodeBsdfPrincipled')
            links.new(color, surface.inputs['Base Color'])
            links.new(alpha, surface.inputs['Alpha'])
            surface.inputs['Roughness'].default_value = .8
        else:
            emission = node('ShaderNodeEmission')
            links.new(color, emission.inputs['Color'])
            emission.inputs['Strength'].default_value = 1.
            surface = node('ShaderNodeMixShader')
            links.new(alpha, surface.inputs[0])
            links.new(node('ShaderNodeBsdfTransparent').outputs[0], surface.inputs[1])
            links.new(emission.outputs[0], surface.inputs[2])
        links.new(surface.outputs[0], output.inputs['Surface'])
        return material
    bsdf = node('ShaderNodeBsdfPrincipled')
    output = node('ShaderNodeOutputMaterial'); links.new(bsdf.outputs['BSDF'], output.inputs['Surface'])
    fallback = params['fallbackColor']
    rgb = node('ShaderNodeRGB'); rgb.outputs[0].default_value = (*linear_rgb(fallback), 1)
    color = rgb.outputs[0]
    base = texture('baseColor')
    if base:
        # Match FT-2's opaque core fill; scan alpha never removes core geometry.
        mix = node('ShaderNodeMixRGB'); mix.blend_type = 'MIX'
        mix.inputs[1].default_value = (*linear_rgb(params.get('averageColor', fallback)), 1)
        links.new(base.outputs['Alpha'], mix.inputs[0]); links.new(base.outputs['Color'], mix.inputs[2])
        color = tint_nodes(node, links, params, mix.outputs[0])
    links.new(color, bsdf.inputs['Base Color'])
    roughness = texture('roughness')
    if roughness:
        separate = node('ShaderNodeSeparateColor'); links.new(roughness.outputs['Color'], separate.inputs[0])
        roughness_value = separate.outputs[0]
    else:
        value = node('ShaderNodeValue'); value.outputs[0].default_value = params.get('roughnessFallback', .8)
        roughness_value = value.outputs[0]
    links.new(roughness_value, bsdf.inputs['Roughness'])
    geometry = node('ShaderNodeNewGeometry')
    normal_value = geometry.outputs['Normal']
    normal = texture('normal')
    if normal:
        normal_color = normal.outputs['Color']
        if params['normalGreen'] == '-Y':
            separate = node('ShaderNodeSeparateColor'); links.new(normal_color, separate.inputs[0])
            combine = node('ShaderNodeCombineColor')
            links.new(separate.outputs[0], combine.inputs[0]); links.new(separate.outputs[2], combine.inputs[2])
            inverse = node('ShaderNodeMath'); inverse.operation = 'SUBTRACT'; inverse.inputs[0].default_value = 1
            links.new(separate.outputs[1], inverse.inputs[1]); links.new(inverse.outputs[0], combine.inputs[1])
            normal_color = combine.outputs[0]
        normal_map = node('ShaderNodeNormalMap'); normal_map.space = 'TANGENT'; normal_map.uv_map = 'ScanUV'
        links.new(normal_color, normal_map.inputs['Color']); normal_value = normal_map.outputs['Normal']
        links.new(normal_value, bsdf.inputs['Normal'])
    normal_rotation = node('ShaderNodeVectorMath', 'face_normal_rotation'); normal_rotation.operation = 'MULTIPLY'
    normal_rotation.inputs[1].default_value = (1, 1, 1); links.new(normal_value, normal_rotation.inputs[0])
    normal_scale = node('ShaderNodeVectorMath'); normal_scale.operation = 'MULTIPLY'
    normal_scale.inputs[1].default_value = (.5, .5, .5); links.new(normal_rotation.outputs[0], normal_scale.inputs[0])
    normal_add = node('ShaderNodeVectorMath'); normal_add.operation = 'ADD'
    normal_add.inputs[1].default_value = (.5, .5, .5); links.new(normal_scale.outputs[0], normal_add.inputs[0])
    position = node('ShaderNodeSeparateXYZ'); links.new(geometry.outputs['Position'], position.inputs[0])
    height_scale = node('ShaderNodeMath', 'face_height_scale'); height_scale.operation = 'MULTIPLY'
    links.new(position.outputs['Z'], height_scale.inputs[0])
    height_add = node('ShaderNodeMath', 'face_height_add'); height_add.operation = 'ADD'
    links.new(height_scale.outputs[0], height_add.inputs[0])
    ao = node('ShaderNodeAmbientOcclusion'); ao.inputs['Distance'].default_value = 2*max_diameter
    ao.samples = 16; ao.only_local = False
    for name, socket, is_color in [('baseColor',color,True), ('normal',normal_add.outputs[0],True),
            ('roughness',roughness_value,False), ('height',height_add.outputs[0],False), ('ao',ao.outputs['AO'],False)]:
        aov = node('ShaderNodeOutputAOV'); aov.aov_name = name
        links.new(socket, aov.inputs['Color' if is_color else 'Value'])
    return material


def configure_device(scene, requested):
    scene.cycles.device = requested
    if requested == 'CPU': return {'type':'CPU', 'backend':'CPU', 'devices':[platform.processor()]}
    preferences = bpy.context.preferences.addons['cycles'].preferences
    for backend in ('OPTIX', 'CUDA', 'HIP', 'METAL', 'ONEAPI'):
        try:
            preferences.compute_device_type = backend; preferences.get_devices()
        except (TypeError, RuntimeError): continue
        devices = [device for device in preferences.devices if device.type == backend]
        if devices:
            for device in preferences.devices: device.use = device.type == backend
            return {'type':'GPU', 'backend':backend, 'devices':[device.name for device in devices]}
    raise RuntimeError('--device GPU requested but no supported Cycles GPU was found')


def reflect_scan_v(mesh, yarn):
    cmin, cmax = yarn['materialParameters']['coreBand']
    layer = mesh.uv_layers['ScanUV'].data
    uv = np.empty(len(layer)*2, dtype=np.float32)
    layer.foreach_get('uv', uv)
    uv[1::2] = 2-cmin-cmax-uv[1::2]
    layer.foreach_set('uv', uv)
    mesh.update()


def ribbon_mesh(yarn, W, first, last, width_scale, input_dir, *, preview=False):
    vertices, faces, uvs = hair_ribbon(yarn, W, first, last, width_scale)
    mesh = bpy.data.meshes.new('Hair ' + yarn['id'])
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    layer = mesh.uv_layers.new(name='ScanUV')
    indices = np.empty(len(mesh.loops), dtype=np.int32)
    mesh.loops.foreach_get('vertex_index', indices)
    layer.data.foreach_set('uv', np.asarray(uvs, dtype=np.float32)[indices].reshape(-1))
    mesh.materials.append(material_nodes(yarn, input_dir, None, None, hair=True, preview=preview))
    mesh.update()
    return mesh


def setup_scene(data, args):
    bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete(use_global=False)
    scene = bpy.context.scene; scene.render.engine = 'CYCLES'
    scene.cycles.samples = args.samples; scene.cycles.seed = 0
    scene.cycles.use_denoising = False; scene.cycles.use_adaptive_sampling = False
    scene.cycles.max_bounces = 0
    scene.render.film_transparent = True
    scene.render.use_persistent_data = True
    scene.view_settings.view_transform = 'Standard'; scene.view_settings.look = 'None'
    scene.view_settings.exposure = 0; scene.view_settings.gamma = 1
    scene.world.color = (0,0,0)
    device = configure_device(scene, args.device)
    W,H = data['cell']['W'], data['cell']['H']
    width,height = math.floor(W*args.px_per_mm+.5), math.floor(H*args.px_per_mm+.5)
    if width<1 or height<1: raise ValueError('Resolution gives an empty image')
    scene.render.resolution_x=width; scene.render.resolution_y=height; scene.render.resolution_percentage=100
    # Blender clamps each pixel aspect component to >=1. Preserve the ratio
    # on either side of unity, so the camera and center-ray viewport agree.
    pixel_ratio=H*width/(W*height)
    scene.render.pixel_aspect_x=max(1,1/pixel_ratio)
    scene.render.pixel_aspect_y=max(1,pixel_ratio)
    camera_data=bpy.data.cameras.new('OrthographicFabric'); camera_data.type='ORTHO'
    camera_data.ortho_scale=W; camera_data.sensor_fit='HORIZONTAL'
    camera=bpy.data.objects.new('OrthographicFabric',camera_data); scene.collection.objects.link(camera); scene.camera=camera
    maxd=max(yarn['diameterMm'] for yarn in data['yarns'])
    core = scene.collection
    hair = None
    ribbons = []
    if any('hairBand' in y.get('materialParameters', {}) for y in data['yarns']):
        core = bpy.data.collections.new('Fabric cores')
        hair = bpy.data.collections.new('Scan hair')
        scene.collection.children.link(core)
        scene.collection.children.link(hair)
    materials=[]; object_info={}; copy_report=[]; zmin=math.inf; zmax=-math.inf
    margin=2*maxd
    # Always cover the unshifted cell AND the translated cell. End caps stay outside AO support.
    sx=args.shift_x_px*W/width; sy=args.shift_y_px*H/height
    x_low=min(0,sx,-W-sx); x_high=max(W,W+sx,-sx)
    for yarn_index,yarn in enumerate(data['yarns']):
        if 'materialParameters' not in yarn: yarn['materialParameters']=data['materials'][str(yarn['yarnId'])]
        points=yarn['samples']['points']; radius=outer_radius(data, yarn)
        scale, thickness = section_scales(data, yarn)
        first=min(-2,math.floor((x_low-margin-max(p[0] for p in points)-radius)/W))
        last=max(2,math.ceil((x_high+margin-min(p[0] for p in points)+radius)/W))
        vertices,faces,uvs,segments=sweep(yarn,W,RADIAL,first,last,
                                          width_scale=scale, thickness_scale=thickness)
        zmin=min(zmin,min(v[2] for v in vertices)); zmax=max(zmax,max(v[2] for v in vertices))
        mesh=bpy.data.meshes.new(yarn['id']); mesh.from_pydata(vertices,[],faces); mesh.update()
        layer=mesh.uv_layers.new(name='ScanUV')
        uv_data=np.array(uvs,dtype=np.float32)[np.array([loop.vertex_index for loop in mesh.loops])].reshape(-1)
        layer.data.foreach_set('uv',uv_data)
        for polygon in mesh.polygons: polygon.use_smooth=True
        minimum=min(p[1] for p in points)-radius; maximum=max(p[1] for p in points)+radius
        qfirst=math.ceil((min(0,sy)-margin-maximum)/H)
        qlast=math.floor((max(H,H+sy)+margin-minimum)/H)
        copies=list(range(qfirst,qlast+1))
        ribbon = None
        if 'hairBand' in yarn['materialParameters']:
            ribbon = ribbon_mesh(yarn, W, first, last, scale, args.input_dir)
            ribbons.append((ribbon, yarn))
        for q in copies:
            obj=bpy.data.objects.new(f'{yarn_index+1}:y{q}',mesh); obj.location.y=q*H
            core.objects.link(obj)
            object_info[obj.name]=(yarn_index,yarn,segments,q)
            if ribbon:
                strip = bpy.data.objects.new(f'hair:{yarn_index+1}:y{q}', ribbon)
                strip.location.y = q*H
                hair.objects.link(strip)
        copy_report.append({'id':yarn['id'],'yarnId':yarn['yarnId'], 'xPeriods':[first,last],
            'xPeriodCount':last-first+1,'yCopies':copies,'yCopyCount':len(copies),
            'verticesPerMesh':len(vertices),'polygonsPerMesh':len(faces)})
        del vertices,faces,uvs,uv_data
        materials.append((mesh,yarn))
    for mesh,yarn in materials:
        mesh.materials.append(material_nodes(yarn,args.input_dir,maxd,(zmin,zmax)))
    scene.view_layers[0].aovs.clear() if hasattr(scene.view_layers[0].aovs,'clear') else None
    for name in ('baseColor','normal','height','roughness','ao'):
        aov=scene.view_layers[0].aovs.add(); aov.name=name; aov.type='COLOR' if name in ('baseColor','normal') else 'VALUE'
    hair_pass = None
    if hair:
        children = scene.view_layers[0].layer_collection.children
        children[hair.name].exclude = True
        hair_pass = (core.name, hair.name, ribbons)
    bpy.context.view_layer.update()
    return scene,device,object_info,copy_report,(zmin,zmax),hair_pass


def compositor(scene, face, temp_dir, requested):
    if bpy.app.version >= (5,0,0):
        tree=bpy.data.node_groups.new(f'{face}_channels','CompositorNodeTree')
        scene.compositing_node_group=tree
    else:
        scene.use_nodes=True; tree=scene.node_tree; tree.nodes.clear()
    layers=tree.nodes.new('CompositorNodeRLayers'); layers.scene=scene
    destinations={}
    channels=set(requested)-{'yarnId','classId','normalDirectX'}
    if 'normalDirectX' in requested: channels.add('normal')
    if 'Image' not in channels:
        channels.add('opacity')
    for channel in sorted(channels):
        directory=temp_dir/face/channel; directory.mkdir(parents=True,exist_ok=True)
        output=tree.nodes.new('CompositorNodeOutputFile')
        if hasattr(output.format,'media_type'): output.format.media_type='IMAGE'
        output.format.file_format='OPEN_EXR'; output.format.color_mode='RGBA'; output.format.color_depth='32'
        output.format.exr_codec='ZIP'
        if hasattr(output,'save_as_render'): output.save_as_render=False
        if bpy.app.version >= (5,0,0):
            output.directory=str(directory); output.file_name='channel'
            output.file_output_items.new('RGBA','Image')
        else:
            output.base_path=str(directory); output.file_slots[0].path='channel'
            output.file_slots[0].save_as_render=False
        source='Alpha' if channel=='opacity' else channel
        tree.links.new(layers.outputs[source],output.inputs[0]); destinations[channel]=directory
    return destinations


def load_exr(directory, width, height):
    paths=list(directory.glob('*.exr'))
    if len(paths)!=1: raise RuntimeError(f'Expected one EXR in {directory}: {paths}')
    image=bpy.data.images.load(str(paths[0]),check_existing=False)
    pixels=np.empty(width*height*4,dtype=np.float32); image.pixels.foreach_get(pixels)
    bpy.data.images.remove(image)
    return pixels.reshape(height,width,4)[::-1].copy()


def id_maps(scene, data, object_info, sign, shift_x, shift_y):
    """Unfiltered nearest visible polygon labels, same mesh/BVH as Cycles."""
    width,height=scene.render.resolution_x,scene.render.resolution_y
    W,H=data['cell']['W'],data['cell']['H']; dx,dy=W/width,H/height
    yarn_ids=np.zeros((height,width),dtype=np.uint8); class_ids=np.zeros_like(yarn_ids)
    depsgraph=bpy.context.evaluated_depsgraph_get(); direction=Vector((0,0,-sign))
    camera_z=scene.camera.location.z
    minimum=math.inf; maximum=-math.inf
    for row in range(height):
        y=H-(row+.5)*dy+shift_y*dy
        for column in range(width):
            x=sign*((column+.5)*dx+shift_x*dx)
            hit,location,normal,index,obj,matrix=scene.ray_cast(depsgraph,Vector((x,y,camera_z)),direction)
            if not hit: continue
            z=sign*location.z; minimum=min(minimum,z); maximum=max(maximum,z)
            yarn_index,yarn,segments,q=object_info[obj.original.name]
            period,sample=segments[index//RADIAL]
            points=yarn['samples']['points']; a=Vector(points[sample]); b=Vector(points[sample+1])
            local=location-Vector((period*W,q*H,0)); delta=b-a
            fraction=(local-a).dot(delta)/delta.length_squared
            label=sample if fraction<=.5 else sample+1
            yarn_ids[row,column]=yarn_index+1; class_ids[row,column]=yarn['sampleClasses'][label]
    if minimum==math.inf: raise RuntimeError('No visible yarn surface in camera window')
    return yarn_ids,class_ids,(minimum,maximum)


def render_hair(scene, hair_pass, face, output_dir):
    """Combined is premultiplied scene-linear RGBA. Holdouts block only hair behind the cores."""
    core, hair, ribbons = hair_pass
    if face == 'technicalBack':
        for mesh, yarn in ribbons:
            reflect_scan_v(mesh, yarn)
    layers = scene.view_layers[0].layer_collection.children
    old_bounces = scene.cycles.transparent_max_bounces
    try:
        layers[hair].exclude = False
        layers[core].holdout = True
        scene.cycles.transparent_max_bounces = max(16, old_bounces)
        bpy.context.view_layer.update()
        destination = compositor(scene, face, output_dir/'_render', ['Image'])['Image']
        start = time.perf_counter()
        bpy.ops.render.render()
        seconds = time.perf_counter()-start
        return load_exr(destination, scene.render.resolution_x, scene.render.resolution_y), seconds
    finally:
        layers[core].holdout = False
        layers[hair].exclude = True
        scene.cycles.transparent_max_bounces = old_bounces
        bpy.context.view_layer.update()


def render_face(scene,data,object_info,zrange,face,args,hair_pass=None):
    start=time.perf_counter(); sign=1 if face=='technicalFace' else -1
    W,H=data['cell']['W'],data['cell']['H']; width,height=scene.render.resolution_x,scene.render.resolution_y
    low,high=zrange if sign==1 else (-zrange[1],-zrange[0])
    far=max(abs(low),abs(high),W,H)+10
    scene.camera.location=(sign*(W/2+args.shift_x_px*W/width),H/2+args.shift_y_px*H/height,sign*far)
    scene.camera.rotation_euler=(0,0,0) if sign==1 else (0,math.pi,0)
    scene.camera.data.clip_start=.001; scene.camera.data.clip_end=4*far
    bpy.context.view_layer.update()
    ids_start=time.perf_counter()
    yarn_ids,class_ids,(low,high)=id_maps(scene,data,object_info,sign,0,0)
    canonical_rays_seconds=time.perf_counter()-ids_start
    span=high-low
    if span<=0: raise RuntimeError('Visible height range is empty')
    for material in bpy.data.materials:
        if not material.use_nodes or 'face_normal_rotation' not in material.node_tree.nodes: continue
        nodes=material.node_tree.nodes
        nodes['face_normal_rotation'].inputs[1].default_value=(sign,1,sign)
        nodes['face_height_scale'].inputs[1].default_value=sign/span
        nodes['face_height_add'].inputs[1].default_value=-low/span
        # Reflected x gives the opposite projected transverse orientation on the back.
        yarn=next(y for y in data['yarns'] if y['id']==material.name)
        # Change the actual mesh UVs, so NormalMap's tangent basis follows the
        # same reflected V axis as Image Texture (not merely shader coordinates).
        if sign == -1:
            meshes={obj.data.name:obj.data for obj in scene.objects if obj.type=='MESH'
                    and obj.data.materials and obj.data.materials[0]==material}
            for mesh in meshes.values():
                reflect_scan_v(mesh, yarn)
    bpy.context.view_layer.update()
    destinations=compositor(scene,face,args.output_dir/'_render',args.channels)
    render_start=time.perf_counter(); bpy.ops.render.render(); render_seconds=time.perf_counter()-render_start
    render_peak=memory_peak_bytes()
    alpha=load_exr(destinations['opacity'],width,height)[:,:,0]
    alpha=np.clip(alpha,0,1); visible=alpha>1e-8
    opacity = alpha
    if hair_pass:
        hair, hair_seconds = render_hair(scene, hair_pass, face, args.output_dir)
        ha = np.clip(hair[:, :, 3], 0, 1)
        remaining = alpha*(1-ha)
        opacity = ha + remaining
        covered = opacity > 1e-8
        divisor = np.where(covered, opacity, 1.)[:, :, None]
        core_weight = remaining[:, :, None]/divisor
        hair_weight = ha[:, :, None]/divisor
    channel_times={}; outputs={}
    def save(channel,pixels,bits=8,srgb=False):
        path=args.output_dir/f'{face}_{channel}.png'
        write_png(path,pixels,bits,srgb); outputs[channel]=path.name
    for channel in sorted(destinations):
        channel_start=time.perf_counter()
        derived_seconds=0
        if channel=='opacity':
            if channel in args.channels: save(channel,np.rint(opacity*255).astype(np.uint8))
        else:
            pixels=load_exr(destinations[channel],width,height)[:,:,:3]
            # AOVs are premultiplied by coverage. Keep opaque core colors/normal vectors at AA edges.
            pixels[visible]/=alpha[visible,None]; pixels[~visible]=0
            if hair_pass and channel != 'height':
                if channel == 'baseColor':
                    pixels = pixels*core_weight + hair[:, :, :3]/divisor
                else:
                    # AOV normals are encoded to [0,1]. Linear mixing commutes
                    # with decoding, then the existing normalization runs below.
                    value = {'roughness': .8, 'ao': 1., 'normal': (.5, .5, 1.)}[channel]
                    pixels = pixels*core_weight + hair_weight*np.asarray(value, dtype=np.float32)
                pixels[~covered] = 0
            if channel=='baseColor':
                pixels=np.maximum(pixels,0)
                pixels=np.where(pixels<=.0031308,12.92*pixels,1.055*pixels**(1/2.4)-.055)
                save(channel,np.rint(np.clip(pixels,0,1)*255).astype(np.uint8),srgb=True)
            elif channel=='normal':
                normals=pixels*2-1; lengths=np.linalg.norm(normals,axis=2)
                valid=covered if hair_pass else visible
                normals[valid]/=np.maximum(lengths[valid,None],1e-12)
                pixels=normals*.5+.5; pixels[~valid]=(.5,.5,1)
                encoded=np.rint(np.clip(pixels,0,1)*255).astype(np.uint8)
                if channel in args.channels: save(channel,encoded)
                if 'normalDirectX' in args.channels:
                    derived_start=time.perf_counter()
                    encoded[:,:,1]=255-encoded[:,:,1]; save('normalDirectX',encoded)
                    derived_seconds=time.perf_counter()-derived_start
                    channel_times['normalDirectX']={'renderGroup':face,'renderSeconds':None,
                        'encodeSeconds':derived_seconds,'derivedFrom':'normal','peakProcessMemoryBytes':memory_peak_bytes()}
            elif channel=='height': save(channel,np.rint(np.clip(pixels[:,:,0],0,1)*65535).astype(np.uint16),16)
            else: save(channel,np.rint(np.clip(pixels[:,:,0],0,1)*255).astype(np.uint8))
        channel_times[channel]={'renderGroup':face,'renderSeconds':None,
            'encodeSeconds':time.perf_counter()-channel_start-derived_seconds,'peakProcessMemoryBytes':memory_peak_bytes()}
    ids_time=canonical_rays_seconds
    if 'yarnId' in args.channels or 'classId' in args.channels:
        if args.shift_x_px or args.shift_y_px:
            ids_start=time.perf_counter()
            yarn_ids,class_ids,_=id_maps(scene,data,object_info,sign,args.shift_x_px,args.shift_y_px)
            ids_time+=time.perf_counter()-ids_start
        for name,pixels in [('yarnId',yarn_ids),('classId',class_ids)]:
            if name not in args.channels: continue
            encoding_start=time.perf_counter(); save(name,pixels)
            channel_times[name]={'renderGroup':'centerPixelMeshRayCast','renderSeconds':None,
                'encodeSeconds':time.perf_counter()-encoding_start,'peakProcessMemoryBytes':memory_peak_bytes()}
    print(f'BL0_FACE_COMPLETE {face} renderSeconds={render_seconds:.3f} totalSeconds={time.perf_counter()-start:.3f}',flush=True)
    return {'heightRangeMm':[low,high],'heightRangeBasis':'visible mesh surface at canonical unshifted cell pixel centers; recomputed identically for translated renders',
        'cameraShiftSamplePixels':[args.shift_x_px,-args.shift_y_px],
        'cameraWindowMm':[args.shift_x_px*W/width,args.shift_y_px*H/height,W,H],
        'renderGroup':{'id':face,'seconds':render_seconds,'channels':list(destinations),
                       'peakProcessMemoryBytes':render_peak},
        **({'hairRenderSeconds':hair_seconds} if hair_pass else {}),
        'idRayCastSeconds':ids_time,'channelTimings':channel_times,'outputs':outputs,
        'totalSeconds':time.perf_counter()-start}


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--in',dest='input_dir',type=Path,required=True)
    parser.add_argument('--out',dest='output_dir',type=Path,required=True)
    parser.add_argument('--px-per-mm',type=float,default=400)
    parser.add_argument('--samples',type=int,default=256)
    parser.add_argument('--device',choices=('CPU','GPU'),default='CPU')
    parser.add_argument('--shift-x-px',type=int,default=0)
    parser.add_argument('--shift-y-px',type=int,default=0)
    parser.add_argument('--channels',default=','.join(MAPS))
    args=parser.parse_args(sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else [])
    args.channels=args.channels.split(',')
    if not set(args.channels)<=set(MAPS): raise ValueError('Unknown channel')
    if args.samples<1 or not math.isfinite(args.px_per_mm) or args.px_per_mm<=0: raise ValueError('Samples and px/mm must be positive')
    if bpy.app.version<(4,2,0): raise RuntimeError('Blender >=4.2 required')
    args.input_dir=args.input_dir.resolve(); args.output_dir=args.output_dir.resolve(); args.output_dir.mkdir(parents=True,exist_ok=True)
    source=(args.input_dir/'structure.json').read_bytes(); data=json.loads(source)
    if data['format']!='knitscape-structure-centerlines' or data['version']!=1: raise ValueError('Unsupported structure format')
    if data['cell'].get('S',0)!=0: raise ValueError('Only rectangular S=0 cells supported')
    if not 0<len(data['yarns'])<=255: raise ValueError('8-bit yarn IDs support 1..255 exported yarns')
    for yarn in data['yarns']:
        points=yarn['samples']['points']; displacement=np.array(points[-1])-np.array(points[0])
        if not np.allclose(displacement,[data['cell']['W'],0,0],rtol=0,atol=1e-7): raise ValueError(f"Nonperiodic endpoints: {yarn['id']}")
        if not len(points)==len(yarn['samples']['tangents'])==len(yarn['samples']['arcLengths'])==len(yarn['sampleClasses']):
            raise ValueError('Sample arrays must have equal lengths')
    start=time.perf_counter(); scene,device,info,copies,zrange,hair_pass=setup_scene(data,args); scene_time=time.perf_counter()-start
    metadata={'format':'knitscape-blender-texture','version':1,'structureSha256':hashlib.sha256(source).hexdigest(),
        'source':data.get('source'),'W':data['cell']['W'],'H':data['cell']['H'],'units':'mm',
        'width':scene.render.resolution_x,'height':scene.render.resolution_y,'pxPerMm':args.px_per_mm,
        'pixelPitchMm':[data['cell']['W']/scene.render.resolution_x,data['cell']['H']/scene.render.resolution_y],
        'pixelAspectRelativeError':abs((data['cell']['W']/scene.render.resolution_x)/(data['cell']['H']/scene.render.resolution_y)-1),
        'blenderVersion':bpy.app.version_string,'device':device,'samples':args.samples,'seed':0,'denoising':False,
        'colorManagement':{'viewTransform':'Standard','look':'None','dataEncoding':'raw linear AOV, explicit PNG encoding'},
        'radialSegments':RADIAL,'copies':copies,'totalYCopies':sum(row['yCopyCount'] for row in copies),
        'uv':{'logical':'v=arcLength/adjustedRepeatLengthMm; u=projected transverse mapped to coreBand',
              'storedScanUV':'U=logical v; V=1-(coreMid+coreHalf*cos(theta)); reverse transverse for technicalBack',
              'visibleHalf':'cos(theta) uses projected circular radius, same scan repeated on both visible semicircles',
              'normalDetail':'raw scan tangent normal, normalGreen corrected; no FT-2 row-profile removal'},
        'yarnUV':[{'id':y['id'],**{key:y['materialParameters'][key] for key in ('adjustedRepeatLengthMm','repeatCount','coreBand','normalGreen')}} for y in data['yarns']],
        'conventions':{'technicalFace':'+z view','technicalBack':'rotation (x,y,z)->(-x,y,-z), +z view','row0':'maximum face y',
            'normal':'fabric plane tangent space (face +x, +y up, outward +z); OpenGL RGB=(n+1)/2',
            'normalDirectX':'normal G=255-OpenGL G','ids':'same Blender mesh scene.ray_cast at exact pixel centers; no AA; 0=gap',
            'yarnId':'exported yarn array index+1','classId':'nearest source sample along hit segment; same numeric sampleClasses'},
        'encodings':{'baseColor':'sRGB RGB8','normal':'linear RGB8','normalDirectX':'linear RGB8',
            'height':'linear gray16; 0=min,65535=max; gap=0','roughness':'linear gray8 material AOV',
            'ao':'linear gray8 Cycles AO AOV','opacity':'linear gray8 AA coverage','yarnId':'raw gray8','classId':'raw gray8'},
        'aoDistanceMm':2*max(y['diameterMm'] for y in data['yarns']),
        'timing':{'sceneBuildSeconds':scene_time},'faces':{}}
    if 'appearance' in data:
        metadata['appearance'] = data['appearance']
        for row, yarn in zip(metadata['yarnUV'], data['yarns']):
            params = yarn['materialParameters']
            if 'hairBand' in params:
                row.update(hairBand=params['hairBand'], hairRho=params['hairRho'])
            if 'tintColor' in params and average_luminance(params) < 1e-4:
                row['tintSkipped'] = 'Linear average luminance below 1e-4'
    print(f'BL0_SCENE_COMPLETE seconds={scene_time:.3f} memory={memory_peak_bytes()}',flush=True)
    for face in ('technicalFace','technicalBack'):
        metadata['faces'][face]=render_face(scene,data,info,zrange,face,args,hair_pass)
        (args.output_dir/'metadata.json').write_text(json.dumps(metadata,indent=2,ensure_ascii=False),encoding='utf8')
    metadata['timing']['totalSeconds']=time.perf_counter()-start
    metadata['peakProcessMemoryBytes']=memory_peak_bytes()
    metadata['memoryMeasurement']='OS process peak resident working set; includes Blender, meshes, render buffers; excludes dedicated GPU VRAM'
    metadata['renderTiming']='one Cycles render group per face produces all requested material AOVs; shared time is not additive across channels'
    if hair_pass:
        metadata['renderTiming'] += '; hairRenderSeconds is the separate Combined pass per face'
    (args.output_dir/'metadata.json').write_text(json.dumps(metadata,indent=2,ensure_ascii=False),encoding='utf8')
    print('BL0_COMPLETE '+str(args.output_dir/'metadata.json'),flush=True)


if __name__=='__main__': main()
