"""Small Blender-only regression fixture; never part of npm validate."""
import importlib.util
import pathlib
import struct
import sys
import tempfile
import unittest

sys.dont_write_bytecode = True

PATH = pathlib.Path(__file__).with_name('bake_knit_texture.py')


class BakeContract(unittest.TestCase):
    def setUp(self):
        self.assertTrue(PATH.is_file(), 'BL-0 headless baker has not been implemented')
        spec = importlib.util.spec_from_file_location('baker', PATH)
        self.baker = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(self.baker)

    def test_continuous_periodic_sweep_and_exact_centers(self):
        yarn = dict(diameterMm=0.2, lengthMm=1.,
                    samples=dict(points=[[0,0,0],[.5,0,0],[1,0,0]],
                                 tangents=[[1,0,0]]*3, arcLengths=[0,.5,1]),
                    sampleClasses=[1,2,1],
                    materialParameters=dict(adjustedRepeatLengthMm=.5, coreBand=[.2,.8]))
        vertices, faces, uvs, segments = self.baker.sweep(yarn, 1., 16, -2, 2)
        self.assertEqual(len(vertices), 11*16)
        self.assertEqual(len(faces), 10*16)
        for ring in range(11):
            center = [sum(vertices[ring*16+k][d] for k in range(16))/16 for d in range(3)]
            self.assertAlmostEqual(center[0], -2+ring*.5)
            self.assertAlmostEqual(center[1], 0)
            self.assertAlmostEqual(center[2], 0)
        self.assertAlmostEqual(uvs[0][0], -4.)
        self.assertEqual(len(segments), 10)

    def test_widening_and_scan_strips_share_centers_and_edge_uvs(self):
        yarn = dict(diameterMm=.2, lengthMm=1., role='main',
                    samples=dict(points=[[0,0,0],[.5,0,0],[1,0,0]],
                                 tangents=[[1,0,0]]*3, arcLengths=[0,.5,1]),
                    materialParameters=dict(adjustedRepeatLengthMm=.5, coreBand=[.3,.7],
                                            hairBand=[.2,.8], hairRho=1.5))
        for width in (1.15, 1.25, 1.35):
            data = dict(appearance=dict(coreWidth=width, coreThickness=width**-.5))
            w, t = self.baker.section_scales(data, yarn)
            self.assertEqual(self.baker.section_scales(data, dict(yarn, role='plating')), (1., 1.))
            tube, _, uv, _ = self.baker.sweep(yarn, 1., 16, -2, 2, width_scale=w, thickness_scale=t)
            strips, faces, scan = self.baker.hair_ribbon(yarn, 1., -2, 2, w)
            self.assertEqual(len(strips), 11*4)
            self.assertEqual(len(faces), 10*2)
            for ring in range(11):
                base = ring*16
                for axis, target in enumerate((-2+ring*.5, 0, 0)):
                    self.assertAlmostEqual(sum(p[axis] for p in tube[base:base+16])/16, target)
                self.assertAlmostEqual(tube[base][1], -.1*width)
                self.assertAlmostEqual(tube[base+4][2], .1*width**-.5)
                self.assertAlmostEqual(strips[ring*4][1], .15*width)
                for side, edge in ((1, 8), (2, 0)):
                    self.assertEqual(scan[ring*4+side], uv[base+edge])
                    self.assertEqual(strips[ring*4+side][:2], tube[base+edge][:2])

    def test_png16_preserves_integer_values_and_scanline_order(self):
        import numpy as np
        with tempfile.TemporaryDirectory() as tmp:
            path = pathlib.Path(tmp)/'height.png'
            self.baker.write_png(path, np.array([[0,1],[32768,65535]],dtype=np.uint16), 16)
            data = path.read_bytes()
            self.assertEqual(struct.unpack('>IIBB',data[16:26]), (2,2,16,0))
            import zlib
            offset=8; payload=b''
            while offset<len(data):
                size=struct.unpack('>I',data[offset:offset+4])[0]
                if data[offset+4:offset+8]==b'IDAT': payload+=data[offset+8:offset+8+size]
                offset+=size+12
            self.assertEqual(zlib.decompress(payload),b'\0\0\0\0\1\0\x80\0\xff\xff')

    def test_reference_camera_frame_with_both_pixel_aspect_directions(self):
        from types import SimpleNamespace
        W, H = 1.769911504, 1.797752809
        data = dict(cell=dict(W=W,H=H), yarns=[dict(
            id='camera-frame-fixture',yarnId='fixture',diameterMm=.2,lengthMm=W,
            samples=dict(points=[[0,.5,0],[W/2,.5,0],[W,.5,0]],
                         tangents=[[1,0,0]]*3,arcLengths=[0,W/2,W]),
            sampleClasses=[1]*3,
            materialParameters=dict(adjustedRepeatLengthMm=W,repeatCount=1,
                coreBand=[0,1],normalGreen='+Y',fallbackColor=[.5,.5,.5],files={}))])
        for px_per_mm, expected_resolution in [(200,(354,360)),(400,(708,719))]:
            with self.subTest(px_per_mm=px_per_mm):
                args=SimpleNamespace(samples=1,device='CPU',px_per_mm=px_per_mm,
                    shift_x_px=0,shift_y_px=0,input_dir=PATH.parent)
                scene,*_=self.baker.setup_scene(data,args)
                width,height=scene.render.resolution_x,scene.render.resolution_y
                self.assertEqual((width,height),expected_resolution)
                frame=scene.camera.data.view_frame(scene=scene)
                actual_width=max(p.x for p in frame)-min(p.x for p in frame)
                actual_height=max(p.y for p in frame)-min(p.y for p in frame)
                self.assertAlmostEqual(actual_width,W,places=6)
                self.assertAlmostEqual(actual_height,H,places=6)
                if px_per_mm==400:
                    # The corrected branch must exactly preserve the original
                    # supported (x=1,y>1) camera frame and stored RNA values.
                    corrected=[tuple(p) for p in frame]
                    corrected_aspect=(scene.render.pixel_aspect_x,scene.render.pixel_aspect_y)
                    scene.render.pixel_aspect_x=1
                    scene.render.pixel_aspect_y=H*width/(W*height)
                    self.assertEqual(corrected_aspect,(scene.render.pixel_aspect_x,scene.render.pixel_aspect_y))
                    self.assertEqual(corrected,[tuple(p) for p in scene.camera.data.view_frame(scene=scene)])
                print(f'BL0_CAMERA_FRAME pxPerMm={px_per_mm} resolution={width}x{height} '
                      f'frameMm={actual_width},{actual_height} '
                      f'pixelAspect={scene.render.pixel_aspect_x},{scene.render.pixel_aspect_y}',flush=True)


if __name__ == '__main__':
    suite=unittest.defaultTestLoader.loadTestsFromTestCase(BakeContract)
    result=unittest.TextTestRunner(verbosity=2).run(suite)
    if not result.wasSuccessful(): raise RuntimeError('BL-0 fixture failed')
