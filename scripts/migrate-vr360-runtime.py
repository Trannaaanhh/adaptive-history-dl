"""Publish tour runtime assets as Cloudinary raw files; keep HTML on the Shell.

Run prepare, upload, apply, then check the tours in a browser before prune.
Original files and resumable progress stay under the ignored .cache directory.
"""
import argparse
from concurrent.futures import ThreadPoolExecutor
import hashlib
import importlib.util
import json
import mimetypes
from pathlib import Path
import re
import time
from urllib.parse import quote, urljoin, urlsplit
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / 'frontend/apps/shell/public/tours'
CACHE = ROOT / '.cache/vr360-runtime-cloudinary'
STATE = CACHE / 'manifest.json'
KINDS = {'.js', '.css', '.xml', '.json', '.png', '.svg', '.webp', '.mp3'}
spec = importlib.util.spec_from_file_location('photo_migration', ROOT / 'scripts/migrate-vr360-cloudinary.py')
photo_migration = importlib.util.module_from_spec(spec)
spec.loader.exec_module(photo_migration)


def save(state):
    STATE.parent.mkdir(parents=True, exist_ok=True)
    temporary = STATE.with_suffix('.tmp')
    temporary.write_text(json.dumps(state, ensure_ascii=False, indent=2), encoding='utf8')
    temporary.replace(STATE)


def prepare(auth):
    if STATE.exists():
        state = json.loads(STATE.read_text(encoding='utf8'))
        if state['cloud'] != auth['cloud_name']:
            raise RuntimeError('Runtime checkpoint belongs to a different account.')
        return state
    paths = [path for path in PUBLIC.rglob('*') if path.is_file() and path.name != 'import-report.json']
    digest = hashlib.sha256()
    for path in sorted(paths):
        digest.update(path.relative_to(PUBLIC).as_posix().encode())
        digest.update(path.read_bytes())
    prefix = 'adaptive-history/tours-360/runtime-' + digest.hexdigest()[:16] + '-media'
    base = 'https://res.cloudinary.com/' + auth['cloud_name'] + '/raw/upload/' + prefix + '/'
    remote = {path.relative_to(PUBLIC).as_posix(): base + quote(path.relative_to(PUBLIC).as_posix(), safe='/')
              for path in paths if path.suffix.lower() in KINDS}
    for path in paths:
        if path.suffix.lower() == '.mp3':
            relative = path.relative_to(PUBLIC).as_posix()
            remote[relative] = remote[relative].replace('/raw/upload/', '/video/upload/').rsplit('.', 1)[0] + '.mp3'
    html = {path.relative_to(PUBLIC).as_posix() for path in paths if path.suffix == '.html'}
    tour_roots = [path.parent for path in paths if path.name == 'tour.xml']
    records = []
    for path in paths:
        relative = path.relative_to(PUBLIC).as_posix()
        data = path.read_bytes()
        original = CACHE / 'originals' / relative
        original.parent.mkdir(parents=True, exist_ok=True)
        original.write_bytes(data)
        if path.suffix.lower() in {'.js', '.css', '.xml', '.json', '.html'} and not data.lstrip().startswith(b'<encrypted>'):
            text = data.decode('utf8')
            root = next((folder for folder in tour_roots if path.is_relative_to(folder)), path.parent)
            # Literal media references in runtime scripts are based on the tour entry.
            for name in sorted(remote.keys() | html, key=len, reverse=True):
                target = remote.get(name, '/tours/' + name)
                aliases = {'/tours/' + name}
                for directory in [root, path.parent]:
                    directory_name = directory.relative_to(PUBLIC).as_posix().rstrip('/') + '/'
                    if name.startswith(directory_name):
                        aliases.add(name.removeprefix(directory_name))
                for alias in aliases:
                    for delimiter in ['"', "'"]:
                        text = text.replace(delimiter + alias + delimiter, delimiter + target + delimiter)
                    text = text.replace('url(' + alias + ')', 'url(' + target + ')')
            if path.suffix == '.html':
                # Relative plugin requests use the raw mirror while HTML stays executable on Shell.
                directory = path.parent.relative_to(PUBLIC).as_posix().strip('.')
                base_tag = '<base href="' + base + (directory + '/' if directory else '') + '">'
                text = text.replace('<head>', '<head>' + base_tag, 1)
            data = text.encode('utf8')
        staged = CACHE / 'staged' / relative
        staged.parent.mkdir(parents=True, exist_ok=True)
        staged.write_bytes(data)
        if relative in remote:
            records.append({'path': relative, 'url': remote[relative], 'public_id': prefix + '/' + (relative.rsplit('.', 1)[0] if path.suffix.lower() == '.mp3' else relative),
                            'resource_type': 'video' if path.suffix.lower() == '.mp3' else 'raw',
                            'bytes': len(data), 'sha256': hashlib.sha256(data).hexdigest()})
    state = {'cloud': auth['cloud_name'], 'prefix': prefix, 'assets': records, 'html': sorted(html), 'applied': False}
    save(state)
    return state


def adapt_local_core(state):
    paths = {item['path'] for item in state['assets']}
    retained = set()
    for relative in paths:
        path = Path(relative)
        if (path.suffix in {'.xml', '.json'} or path.name == 'tour.js'
                or (path.suffix == '.js' and (path.with_suffix('.xml').as_posix() in paths or '/plugins/' in relative))
                or '/skin/' in relative):
            retained.add(relative)
    for path in (CACHE / 'staged').rglob('*'):
        if not path.is_file() or path.suffix not in {'.html', '.xml', '.js', '.css', '.json'}:
            continue
        data = path.read_bytes()
        if data.lstrip().startswith(b'<encrypted>'):
            continue
        text = re.sub(r'<base href="[^"]+">', '', data.decode('utf8'))
        for item in state['assets']:
            if item['path'] in retained:
                text = text.replace(item['url'], '/tours/' + item['path'])
        if path.suffix == '.html':
            directory = path.parent.relative_to(CACHE / 'staged').as_posix() + '/'
            for item in state['assets']:
                if item['path'] not in retained and item['path'].startswith(directory):
                    alias = item['path'].removeprefix(directory)
                    text = text.replace('"' + alias + '?', '"' + item['url'] + '?')
        path.write_text(text, encoding='utf8')
    state['retained_local'] = sorted(retained)
    save(state)


def prune(state, filename):
    if not state.get('applied'):
        raise RuntimeError('Apply and check runtime migration before local cleanup.')
    report = json.loads(Path(filename).read_text(encoding='utf8'))
    catalogue = json.loads((ROOT / 'frontend/apps/shell/src/data/tours.json').read_text(encoding='utf8'))
    if (report.get('errors') or report.get('failures')
            or {tour['slug'] for tour in report.get('tours', []) if tour.get('scenes', 0) > 0} != {tour['slug'] for tour in catalogue}):
        raise RuntimeError('Browser verification is incomplete.')
    retained = set(state['retained_local']) | set(report['local'])
    removed = []
    deletions = []
    for item in state['assets']:
        if item['path'] in retained:
            continue
        if not item.get('uploaded'):
            raise RuntimeError('An asset has not been uploaded.')
        for tree in [PUBLIC, ROOT / 'frontend/apps/shell/dist/tours']:
            path = (tree / item['path']).resolve()
            if not path.is_relative_to(tree.resolve()):
                raise RuntimeError('Unsafe cleanup path.')
            if path.is_file():
                expected = (CACHE / 'staged' / item['path']).read_bytes()
                if path.read_bytes() != expected:
                    raise RuntimeError('Runtime file changed. Cleanup stopped.')
                deletions.append(path)
        removed.append(item['path'])
    # Validate the complete set before deleting any source or build copy.
    for path in deletions:
        path.unlink()
    state['removed_local'] = removed
    state['browser_verification'] = report
    save(state)
    print('Removed local runtime assets:', len(removed))


def upload_one(item, auth):
    if item.get('uploaded'):
        return None
    data = (CACHE / 'staged' / item['path']).read_bytes()
    if hashlib.sha256(data).hexdigest() != item['sha256']:
        return 'Staged runtime changed.'
    for retry in range(3):
        params = {'public_id': item['public_id'], 'timestamp': str(int(time.time())), 'overwrite': 'false', 'type': 'upload'}
        signing = '&'.join(key + '=' + params[key] for key in sorted(params))
        fields = {**params, 'api_key': auth['api_key'], 'signature': hashlib.sha1((signing + auth['api_secret']).encode()).hexdigest()}
        boundary = 'HistoryRaw' + str(time.time_ns())
        body = bytearray()
        for key, value in fields.items():
            body.extend(('--' + boundary + '\r\nContent-Disposition: form-data; name="' + key + '"\r\n\r\n' + value + '\r\n').encode())
        name = Path(item['path']).name
        body.extend(('--' + boundary + '\r\nContent-Disposition: form-data; name="file"; filename="' + name + '"\r\nContent-Type: ' + (mimetypes.guess_type(name)[0] or 'application/octet-stream') + '\r\n\r\n').encode())
        body.extend(data)
        body.extend(('\r\n--' + boundary + '--\r\n').encode())
        try:
            request = Request('https://api.cloudinary.com/v1_1/' + auth['cloud_name'] + '/' + item.get('resource_type', 'raw') + '/upload', data=body,
                              headers={'Content-Type': 'multipart/form-data; boundary=' + boundary})
            with urlopen(request, timeout=90) as response:
                result = json.loads(response.read())
            if result.get('public_id') != item['public_id'] or result.get('bytes') != item['bytes']:
                return 'Cloudinary returned a different runtime asset.'
            with urlopen(Request(item['url'], headers={'Origin': 'http://localhost:3000'}), timeout=60) as response:
                if response.headers.get('Access-Control-Allow-Origin') != '*':
                    return 'Runtime asset did not pass CORS.'
                if hashlib.sha256(response.read()).hexdigest() != item['sha256']:
                    return 'Runtime delivery did not match original bytes.'
                if Path(item['path']).suffix in {'.js', '.css'} and response.headers.get('Content-Disposition', '').startswith('attachment'):
                    return 'Cloudinary forces a script or stylesheet download.'
            return None
        except Exception:
            if retry == 2:
                return 'Runtime upload or delivery failed after three attempts. Credentials were not logged.'
            time.sleep(2 ** retry)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('command', choices=['prepare', 'upload', 'apply', 'prune'])
    parser.add_argument('--credentials-file')
    parser.add_argument('--report')
    args = parser.parse_args()
    if args.command in {'prepare', 'upload'}:
        auth = photo_migration.credentials(args.credentials_file)
        state = prepare(auth)
    else:
        state = json.loads(STATE.read_text(encoding='utf8'))
    if args.command == 'upload':
        with ThreadPoolExecutor(max_workers=6) as pool:
            pending = [item for item in state['assets'] if not item.get('uploaded')]
            for start in range(0, len(pending), 6):
                batch = pending[start:start + 6]
                errors = list(pool.map(lambda item: upload_one(item, auth), batch))
                for item, error in zip(batch, errors):
                    if not error:
                        item['uploaded'] = True
                save(state)
                if any(errors):
                    raise RuntimeError(next(error for error in errors if error))
                print('Runtime assets uploaded and verified', sum(bool(item.get('uploaded')) for item in state['assets']), '/', len(state['assets']), flush=True)
    if args.command == 'apply':
        if not all(item.get('uploaded') for item in state['assets']):
            raise RuntimeError('Complete runtime upload before applying.')
        adapt_local_core(state)
        for staged in (CACHE / 'staged').rglob('*'):
            if staged.is_file():
                destination = PUBLIC / staged.relative_to(CACHE / 'staged')
                destination.write_bytes(staged.read_bytes())
        state['applied'] = True
        save(state)
    if args.command == 'prune':
        if not args.report:
            parser.error('--report is required for prune')
        prune(state, args.report)
    print('Runtime assets:', len(state['assets']), 'HTML entries retained:', len(state['html']))


if __name__ == '__main__':
    try:
        main()
    except (RuntimeError, OSError) as error:
        print(str(error) if isinstance(error, RuntimeError) else 'Cannot access runtime migration files.')
        raise SystemExit(1)
