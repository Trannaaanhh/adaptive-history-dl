import importlib.util
from pathlib import Path
import tempfile
import unittest

spec = importlib.util.spec_from_file_location('runtime_migration', Path(__file__).with_name('migrate-vr360-runtime.py'))
migration = importlib.util.module_from_spec(spec)
spec.loader.exec_module(migration)


class RuntimeMigrationChecks(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory()
        self.addCleanup(self.directory.cleanup)
        migration.ROOT = Path(self.directory.name)
        migration.PUBLIC = migration.ROOT / 'public/tours'
        migration.CACHE = migration.ROOT / '.cache/runtime'
        migration.STATE = migration.CACHE / 'manifest.json'
        folder = migration.PUBLIC / 'site'
        folder.mkdir(parents=True)
        (folder / 'index.html').write_text('<html><head></head><script src="tour.js"></script><iframe src="search.html"></iframe></html>', encoding='utf8')
        (folder / 'search.html').write_text('<html><head></head></html>', encoding='utf8')
        (folder / 'tour.js').write_text('fetch("audio.mp3");', encoding='utf8')
        (folder / 'tour.xml').write_text('<krpano><include url="skin.xml"/></krpano>', encoding='utf8')
        (folder / 'skin.xml').write_text('<encrypted>fixture%SWFPATH%</encrypted>', encoding='utf8')
        (folder / 'audio.mp3').write_bytes(b'fixture audio')
        self.state = migration.prepare({'cloud_name': 'fixture'})

    def test_html_stays_local_with_raw_resource_base(self):
        html = (migration.CACHE / 'staged/site/index.html').read_text(encoding='utf8')
        self.assertIn('<base href="https://res.cloudinary.com/fixture/raw/upload/', html)
        self.assertIn('src="/tours/site/search.html"', html)
        self.assertNotIn('site/index.html', [item['path'] for item in self.state['assets']])

    def test_audio_uses_video_delivery(self):
        audio = next(item for item in self.state['assets'] if item['path'].endswith('.mp3'))
        self.assertEqual(audio['resource_type'], 'video')
        self.assertIn('/video/upload/', audio['url'])
        self.assertFalse(audio['public_id'].endswith('.mp3'))

    def test_encrypted_xml_is_preserved(self):
        original = (migration.PUBLIC / 'site/skin.xml').read_bytes()
        self.assertEqual((migration.CACHE / 'staged/site/skin.xml').read_bytes(), original)

    def test_checkpoint_requires_same_cloudinary_account(self):
        with self.assertRaises(RuntimeError):
            migration.prepare({'cloud_name': 'other'})


if __name__ == '__main__':
    unittest.main()
