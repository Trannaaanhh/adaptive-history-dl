import importlib.util
from pathlib import Path
import unittest

spec = importlib.util.spec_from_file_location('vr360_import', Path(__file__).with_name('import-vr360.py'))
collector = importlib.util.module_from_spec(spec)
spec.loader.exec_module(collector)


class TourImportTests(unittest.TestCase):
    def test_cube_levels_include_every_face_and_padded_tile(self):
        scene = {'images': [{'kind': 'cube', 'multires': '512,1024,1536',
                             'resolved_url': 'https://vr360.ai.vn/panos/%s/l%l/%0v/l%l_%s_%0v_%0h.jpg'}]}
        urls = list(collector.tile_urls(scene))
        self.assertEqual(len(urls), 6 * (4 + 9))
        self.assertEqual(len(set(urls)), len(urls))
        self.assertIn('https://vr360.ai.vn/panos/f/l2/03/l2_f_03_03.jpg', urls)
        self.assertFalse(any('%' in url for url in urls))

    def test_unpadded_tiles_and_partial_edge(self):
        scene = {'images': [{'kind': 'cube', 'multires': '1024,1280',
                             'resolved_url': 'https://vr360.ai.vn/%s/%l/%v_%h.jpg'}]}
        urls = list(collector.tile_urls(scene))
        self.assertEqual(len(urls), 24)
        self.assertIn('https://vr360.ai.vn/f/1/2_2.jpg', urls)

    def test_reject_path_traversal(self):
        for url in ['https://vr360.ai.vn/../bad.js', 'https://vr360.ai.vn/%2e%2e/bad.js']:
            with self.assertRaises(ValueError):
                collector.local_path(url)

    def test_directory_entry_and_versioned_asset(self):
        self.assertTrue(str(collector.local_path('https://vr360.ai.vn/site/')).endswith('index.html'))
        self.assertEqual(collector.clean('https://vr360.ai.vn/site/tour.js?v=1#part'),
                         'https://vr360.ai.vn/site/tour.js')


if __name__ == '__main__':
    unittest.main()
