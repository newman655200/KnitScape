"""Small real Cycles render probe for color/data encoding and scan normal basis.

blender -b --factory-startup --python-exit-code 1 -P tools/blender/validate_render.py
-- --out <local archive folder>. Not part of npm validate.
"""
import argparse
import importlib.util
import json
from pathlib import Path
import subprocess
import sys
import struct
import zlib

sys.dont_write_bytecode = True

import bpy
import numpy as np


def read_png(path):
    data=path.read_bytes(); width,height,bits,color=struct.unpack('>IIBB',data[16:26])
    channels={0:1,2:3}[color]; offset=8; packed=b''
    while offset<len(data):
        size=struct.unpack('>I',data[offset:offset+4])[0]
        if data[offset+4:offset+8]==b'IDAT': packed+=data[offset+8:offset+8+size]
        offset+=size+12
    raw=zlib.decompress(packed); stride=width*channels*(bits//8)
    assert all(raw[row*(stride+1)]==0 for row in range(height))
    raw=b''.join(raw[row*(stride+1)+1:(row+1)*(stride+1)] for row in range(height))
    return np.frombuffer(raw,dtype='>u2' if bits==16 else np.uint8).reshape(height,width,channels)


parser=argparse.ArgumentParser(); parser.add_argument('--out',type=Path,required=True)
args=parser.parse_args(sys.argv[sys.argv.index('--')+1:]); args.out.mkdir(parents=True,exist_ok=True)
source=args.out/'input'; source.mkdir(exist_ok=True)
baker_path=Path(__file__).with_name('bake_knit_texture.py')
spec=importlib.util.spec_from_file_location('baker',baker_path)
baker=importlib.util.module_from_spec(spec); spec.loader.exec_module(baker)
baker.write_png(source/'normal.png',np.full((4,4,3),[128,191,238],dtype=np.uint8))
data={'format':'knitscape-structure-centerlines','version':1,'cell':{'W':1.,'H':1.,'S':0,'m':1,'n':2},'yarns':[]}
for index,normal_green in enumerate(('+Y','-Y')):
    y=(16.5+32*index)/64
    data['yarns'].append({'id':f'probe-{index}','yarnId':str(index),'role':'main','feed':index,
        'diameterMm':.3,'lengthMm':1.,'periodicDisplacement':[1,0,0],
        'samples':{'points':[[i/8,y,0] for i in range(9)],'tangents':[[1,0,0]]*9,'arcLengths':[i/8 for i in range(9)]},
        'sampleClasses':[1]*9,'materialParameters':{'adjustedRepeatLengthMm':1.,'repeatCount':1,
        'coreBand':[0.,1.],'normalGreen':normal_green,'roughnessSource':'ASSUMPTION','roughnessFallback':.8,
        'color':'#4080c0','fallbackColor':[64/255,128/255,192/255],'files':{'normal':'normal.png'}}})
(source/'structure.json').write_text(json.dumps(data),encoding='utf8')
output=args.out/'output'
command=[bpy.app.binary_path,'-b','--factory-startup','--python-exit-code','1','-P',str(baker_path),
    '--','--in',str(source),'--out',str(output),'--px-per-mm','64','--samples','64','--device','CPU']
result=subprocess.run(command,capture_output=True,text=True)
(args.out/'render.log').write_text(result.stdout+'\n'+result.stderr,encoding='utf8')
assert result.returncode==0,(result.returncode,result.stderr)
report={}
for face in ('technicalFace','technicalBack'):
    normals=read_png(output/f'{face}_normal.png')
    dx=read_png(output/f'{face}_normalDirectX.png')
    assert np.array_equal(dx[:,:,1],255-normals[:,:,1]),'DirectX must invert encoded green exactly'
    opacity=read_png(output/f'{face}_opacity.png')[:,:,0]
    color=read_png(output/f'{face}_baseColor.png')
    roughness=read_png(output/f'{face}_roughness.png')[:,:,0]
    opaque=opacity==255
    assert np.max(np.abs(color[opaque].astype(int)-[64,128,192]))<=1,'sRGB transfer changed fallback color'
    assert np.max(np.abs(roughness[opacity>0].astype(int)-204))<=1,'roughness got display gamma or incorrect unpremultiply'
    assert np.any((opacity>0)&(opacity<255)),'opacity should contain antialiased edges'
    plus=normals[47,32].astype(int); minus=normals[15,32].astype(int)
    expected_sign=1 if face=='technicalFace' else -1
    assert expected_sign*(plus[1]-128)>40,(face,'+Y scan direction',plus)
    assert expected_sign*(minus[1]-128)<-40,(face,'-Y scan direction',minus)
    assert abs(plus[0]-128)<8 and abs(minus[0]-128)<8,'scan Y incorrectly rotated onto fabric X'
    assert plus[2]>225 and minus[2]>225,'normal should point outward'
    assert read_png(output/f'{face}_height.png').dtype==np.dtype('>u2')
    report[face]={'normalPlusY':plus.tolist(),'normalMinusY':minus.tolist(),'roughnessOpaque':204,
                  'baseColorOpaque':[64,128,192],'DirectXGreenInversion':'exact','antialiasedOpacity':True}
(args.out/'validation.json').write_text(json.dumps(report,indent=2),encoding='utf8')
print('BL0_RENDER_VALIDATION_PASS '+json.dumps(report),flush=True)
