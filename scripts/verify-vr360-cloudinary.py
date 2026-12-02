import importlib.util
import json
from pathlib import Path
import tempfile
import unittest

spec = importlib.util.spec_from_file_location('migration', Path(__file__).with_name('migrate-vr360-cloudinary.py'))
migration = importlib.util.module_from_spec(spec)
spec.loader.exec_module(migration)


class CloudinaryTourChecks(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.addCleanup(self.directory.cleanup)
        root = Path(self.directory.name)
        migration.ROOT = root
        migration.PUBLIC = root / 'frontend/apps/shell/public/tours'
        migration.CATALOG = root / 'frontend/apps/shell/src/data/tours.json'
        migration.STATE = root / '.cache/vr360-cloudinary.json'
        migration.BACKUP = root / '.cache/originals'
        self.export = migration.PUBLIC / 'assets/site/tour.xml'
        self.export.parent.mkdir(parents=True)
        photograph = migration.PUBLIC / 'assets/site/panos/test.tiles/f/l1/01/l1_f_01_01.jpg'
        photograph.parent.mkdir(parents=True)
        photograph.write_bytes(b'fixture photograph')
        cover = migration.PUBLIC / 'place/cover.jpg'
        cover.parent.mkdir(parents=True)
        cover.write_bytes(b'fixture cover')
        self.export.write_text('<krpano><cube url="panos/test.tiles/%s/l%l/%0v/l%l_%s_%0v_%0h.jpg"/><hotspot url="skin/arrow.png"/></krpano>', encoding='utf8')
        migration.CATALOG.parent.mkdir(parents=True)
        migration.CATALOG.write_text(json.dumps([{'thumbnail': '/tours/place/cover.jpg'}]), encoding='utf8')
        self.state = migration.plan({'cloud_name': 'fixture'})

    def test_apply_preserves_multiresolution_tokens_and_plugin_images(self):
        self.state['verified'] = True
        migration.apply(self.state)
        text = self.export.read_text(encoding='utf8')
        self.assertIn('https://res.cloudinary.com/fixture/image/upload/', text)
        self.assertIn('%s/l%l/%0v/l%l_%s_%0v_%0h.jpg', text)
        self.assertIn('url="skin/arrow.png"', text)
        self.assertTrue((migration.BACKUP / self.export.relative_to(migration.ROOT)).is_file())
        original = text
        migration.apply(self.state)
        self.assertEqual(self.export.read_text(encoding='utf8'), original)

    def test_gallery_json_and_embedded_html_are_rewritten(self):
        image = migration.PUBLIC / 'assets/site/assets/library/image/photo.jpg'
        image.parent.mkdir(parents=True)
        image.write_bytes(b'gallery photo')
        self.state = migration.plan({'cloud_name': 'fixture'})
        config = self.export.parent / 'gallery.json'
        config.write_text(json.dumps({'photo': 'assets/library/image/photo.jpg',
                                      'html': '<img src="assets/library/image/photo.jpg">'}), encoding='utf8')
        self.state['verified'] = True
        migration.apply(self.state)
        result = json.loads(config.read_text(encoding='utf8'))
        self.assertTrue(result['photo'].startswith('https://res.cloudinary.com/'))
        self.assertIn('https://res.cloudinary.com/', result['html'])

    def test_apply_waits_for_upload_verification(self):
        with self.assertRaises(RuntimeError):
            migration.apply(self.state)
        self.assertNotIn('cloudinary', self.export.read_text(encoding='utf8'))

    def test_journal_resumes_only_matching_snapshot(self):
        path = self.state['photos'][0]['path']
        migration.journal(self.state, 'uploaded', [path])
        migration.journal({'prefix': 'different'}, 'uploaded', [self.state['photos'][1]['path']])
        state = migration.load()
        self.assertTrue(state['photos'][0]['uploaded'])
        self.assertFalse(state['photos'][1].get('uploaded', False))

    def test_cleanup_requires_browser_check(self):
        self.state.update(verified=True, applied=True)
        with self.assertRaises(RuntimeError):
            migration.prune(self.state)
        self.assertTrue((migration.PUBLIC / self.state['photos'][0]['path']).exists())


if __name__ == '__main__':
    unittest.main()
