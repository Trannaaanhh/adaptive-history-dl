"""Move public panorama photographs to Cloudinary without changing the viewer.

Commands: plan, upload, verify, apply, prune. Credentials are read from process
environment or --credentials-file. No credentials are written to the checkpoint.
The checkpoint and original XML backups live under the ignored .cache directory.
"""
import argparse
from concurrent.futures import ThreadPoolExecutor, wait, FIRST_COMPLETED
import hashlib
import http.client
import json
import mimetypes
import os
from pathlib import Path
import re
import shutil
import threading
import time
from urllib.parse import quote, urljoin, urlsplit
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / 'frontend/apps/shell/public/tours'
CATALOG = ROOT / 'frontend/apps/shell/src/data/tours.json'
STATE = ROOT / '.cache/vr360-cloudinary.json'
BACKUP = ROOT / '.cache/vr360-cloudinary-originals'
IMAGE_TYPES = {'.jpg', '.jpeg', '.png', '.webp'}
CONNECTIONS = threading.local()


def save(state):
    STATE.parent.mkdir(parents=True, exist_ok=True)
    temporary = STATE.with_suffix('.tmp')
    temporary.write_text(json.dumps(state, ensure_ascii=False, indent=2), encoding='utf8')
    temporary.replace(STATE)


def journal(state, kind, paths):
    if not paths:
        return
    with STATE.with_suffix('.jsonl').open('a', encoding='utf8') as output:
        output.write(json.dumps({'prefix': state['prefix'], 'kind': kind, 'paths': paths}) + '\n')


def load():
    state = json.loads(STATE.read_text(encoding='utf8'))
    by_path = {photo['path']: photo for photo in state['photos']}
    progress = STATE.with_suffix('.jsonl')
    if progress.exists():
        for line in progress.read_text(encoding='utf8').splitlines():
            try:
                record = json.loads(line)
            except json.JSONDecodeError:
                continue
            if record.get('prefix') == state['prefix']:
                for path in record['paths']:
                    if path in by_path:
                        by_path[path][record['kind']] = True
    return state


def credentials(filename):
    values = {}
    if filename:
        for line in Path(filename).read_text(encoding='utf-8-sig').splitlines():
            match = re.match(r'^\s*(?:export\s+)?(CLOUDINARY_[A-Z_]+)\s*=\s*(.*?)\s*$', line)
            if match:
                value = match[2]
                if value.startswith(('"', "'")) and value.endswith(value[0]):
                    value = value[1:-1]
                else:
                    value = value.split(' #', 1)[0].strip()
                values[match[1]] = value
    for key in ('CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET'):
        if os.environ.get(key):
            values[key] = os.environ[key]
    result = {key: values.get('CLOUDINARY_' + key.upper(), '') for key in ('cloud_name', 'api_key', 'api_secret')}
    if not re.fullmatch(r'[a-zA-Z0-9_-]{1,100}', result['cloud_name']) or not all(result.values()):
        raise RuntimeError('Cloudinary credentials are missing or invalid.')
    return result


def delivery_url(state, relative):
    return 'https://res.cloudinary.com/' + state['cloud_name'] + '/image/upload/' + quote(state['prefix'] + '/' + relative, safe='/%')


def plan(auth):
    if STATE.exists():
        state = load()
        if state['cloud_name'] != auth['cloud_name']:
            raise RuntimeError('Checkpoint belongs to another Cloudinary account.')
        if not state.get('applied'):
            existing = {photo['path'] for photo in state['photos']}
            additions = []
            for path in sorted(PUBLIC.rglob('*')):
                if path.is_file() and '/assets/library/image/' in path.as_posix() and path.suffix.lower() in IMAGE_TYPES:
                    relative = path.relative_to(PUBLIC).as_posix()
                    if relative not in existing:
                        data = path.read_bytes()
                        additions.append({'path': relative, 'sha256': hashlib.sha256(data).hexdigest(), 'bytes': len(data),
                                          'public_id': state['prefix'] + '/' + str(Path(relative).with_suffix('')).replace('\\', '/'),
                                          'url': delivery_url(state, relative)})
            if additions:
                state['photos'].extend(additions)
                state['verified'] = False
                save(state)
        return state
    photos = []
    for path in sorted(PUBLIC.rglob('*')):
        if path.is_file() and path.suffix.lower() in IMAGE_TYPES and ('panos' in path.parts or path.name == 'cover.jpg' or '/assets/library/image/' in path.as_posix()):
            data = path.read_bytes()
            photos.append({'path': path.relative_to(PUBLIC).as_posix(), 'sha256': hashlib.sha256(data).hexdigest(), 'bytes': len(data)})
    if not photos:
        raise RuntimeError('No panorama photographs were found.')
    snapshot = hashlib.sha256(json.dumps(photos, sort_keys=True).encode()).hexdigest()[:16]
    state = {'cloud_name': auth['cloud_name'], 'prefix': 'adaptive-history/tours-360/snapshot-' + snapshot,
             'photos': photos, 'applied': False, 'verified': False}
    for photo in photos:
        photo['public_id'] = state['prefix'] + '/' + str(Path(photo['path']).with_suffix('')).replace('\\', '/')
        photo['url'] = delivery_url(state, photo['path'])
    save(state)
    return state


def upload_photo(photo, auth):
    path = PUBLIC / photo['path']
    data = path.read_bytes()
    if hashlib.sha256(data).hexdigest() != photo['sha256']:
        return photo['path'], 'Local photograph changed after planning.'
    for retry in range(3):
        parameters = {'overwrite': 'false', 'public_id': photo['public_id'], 'timestamp': str(int(time.time())), 'type': 'upload'}
        signed = '&'.join(key + '=' + parameters[key] for key in sorted(parameters))
        fields = {**parameters, 'signature': hashlib.sha1((signed + auth['api_secret']).encode()).hexdigest(), 'api_key': auth['api_key']}
        boundary = 'HistoryTour' + os.urandom(12).hex()
        body = bytearray()
        for key, value in fields.items():
            body.extend(('--' + boundary + '\r\nContent-Disposition: form-data; name="' + key + '"\r\n\r\n' + value + '\r\n').encode())
        body.extend(('--' + boundary + '\r\nContent-Disposition: form-data; name="file"; filename="' + path.name + '"\r\nContent-Type: ' + (mimetypes.guess_type(path.name)[0] or 'application/octet-stream') + '\r\n\r\n').encode())
        body.extend(data)
        body.extend(('\r\n--' + boundary + '--\r\n').encode())
        connection = getattr(CONNECTIONS, 'upload', None)
        if connection is None:
            connection = http.client.HTTPSConnection('api.cloudinary.com', timeout=90)
            CONNECTIONS.upload = connection
        try:
            connection.request('POST', '/v1_1/' + auth['cloud_name'] + '/image/upload', body,
                               {'Content-Type': 'multipart/form-data; boundary=' + boundary})
            response = connection.getresponse()
            raw = response.read()
            if response.status in {401, 403, 400}:
                return photo['path'], 'Cloudinary rejected the upload (HTTP ' + str(response.status) + '). Check credentials and account settings.'
            if response.status >= 400:
                raise RuntimeError('Upload temporarily unavailable')
            result = json.loads(raw)
            if result.get('public_id') != photo['public_id'] or result.get('resource_type') != 'image' or result.get('type') != 'upload':
                return photo['path'], 'Cloudinary returned an unexpected asset reference.'
            if result.get('bytes') != photo['bytes']:
                return photo['path'], 'Cloudinary reported a different original file size.'
            return photo['path'], None
        except Exception:
            connection.close()
            CONNECTIONS.upload = None
            if retry == 2:
                return photo['path'], 'Upload failed after three attempts. No credentials were logged.'
            time.sleep(2 ** retry)


def upload(state, auth, limit, workers):
    pending = [photo for photo in state['photos'] if not photo.get('uploaded')]
    if limit:
        pending = pending[:limit]
    by_path = {photo['path']: photo for photo in state['photos']}
    completed = sum(bool(photo.get('uploaded')) for photo in state['photos'])
    pending_photos = iter(pending)
    pool = ThreadPoolExecutor(max_workers=workers)
    running = {}
    def schedule():
        photo = next(pending_photos, None)
        if photo is not None:
            running[pool.submit(upload_photo, photo, auth)] = photo
    for _ in range(workers):
        schedule()
    try:
        while running:
            done, _ = wait(running, return_when=FIRST_COMPLETED)
            successes = []
            failures = []
            for future in done:
                running.pop(future)
                path, error = future.result()
                if error:
                    failures.append(error)
                else:
                    by_path[path]['uploaded'] = True
                    successes.append(path)
                    completed += 1
            journal(state, 'uploaded', successes)
            if failures:
                raise RuntimeError(failures[0])
            for _ in done:
                schedule()
            if completed % 100 < len(done) or len(pending) <= workers:
                print('Uploaded', completed, '/', len(state['photos']), flush=True)
    finally:
        pool.shutdown(wait=True, cancel_futures=True)
        save(state)


def check_photo(photo, original=False):
    parsed = urlsplit(photo['url'])
    if parsed.scheme != 'https' or parsed.netloc != 'res.cloudinary.com':
        return False
    for retry in range(3):
        connection = getattr(CONNECTIONS, 'delivery', None)
        if connection is None:
            connection = http.client.HTTPSConnection('res.cloudinary.com', timeout=30)
            CONNECTIONS.delivery = connection
        try:
            connection.request('GET' if original else 'HEAD', parsed.path,
                               headers={'Origin': 'http://localhost:3000'})
            response = connection.getresponse()
            data = response.read()
            valid = (response.status == 200
                     and response.getheader('Content-Type', '').startswith('image/')
                     and response.getheader('Access-Control-Allow-Origin') in {'*', 'http://localhost:3000'})
            if original:
                valid = valid and hashlib.sha256(data).hexdigest() == photo['sha256']
            if valid:
                return True
        except Exception:
            connection.close()
            CONNECTIONS.delivery = None
        if retry < 2:
            time.sleep(2 ** retry)
    return False


def verify(state, workers):
    photos = [photo for photo in state['photos'] if photo.get('uploaded')]
    if len(photos) != len(state['photos']):
        raise RuntimeError('Upload all photographs before the complete delivery check.')
    by_path = {photo['path']: photo for photo in photos}
    photos = [photo for photo in photos if not photo.get('delivery_verified')]
    pending = iter(photos)
    pool = ThreadPoolExecutor(max_workers=workers)
    running = {}
    completed = 0
    def schedule():
        photo = next(pending, None)
        if photo is not None:
            running[pool.submit(check_photo, photo)] = photo
    for _ in range(workers):
        schedule()
    try:
        while running:
            done, _ = wait(running, return_when=FIRST_COMPLETED)
            passed = []
            failed = False
            for future in done:
                photo = running.pop(future)
                valid = future.result()
                by_path[photo['path']]['delivery_verified'] = valid
                if valid:
                    passed.append(photo['path'])
                else:
                    failed = True
                completed += 1
            journal(state, 'delivery_verified', passed)
            if failed:
                raise RuntimeError('An image failed public delivery or CORS. Local files are retained.')
            for _ in done:
                schedule()
            if completed % 1000 < len(done):
                print('Verified', completed, '/', len(photos), flush=True)
    finally:
        pool.shutdown(wait=True, cancel_futures=True)
        save(state)
    state['verified'] = True
    save(state)


def apply(state):
    if not state.get('verified'):
        raise RuntimeError('Complete upload and delivery verification before applying URLs.')
    known = {photo['path'] for photo in state['photos']}
    roots = {path.split('/panos/')[0] + '/panos/' for path in known if '/panos/' in path}
    export_roots = [path.parent for path in PUBLIC.rglob('tour.xml')]
    originals = [path for folder in export_roots for path in folder.rglob('*')
                 if path.is_file() and path.suffix.lower() in {'.xml', '.js', '.json', '.html', '.css'}]
    originals.append(CATALOG)
    replacements = []
    for path in originals:
        text = path.read_text(encoding='utf8')
        original_text = text
        if text.lstrip().startswith('<encrypted>'):
            continue
        backup = BACKUP / path.relative_to(ROOT)
        backup.parent.mkdir(parents=True, exist_ok=True)
        if not backup.exists():
            shutil.copy2(path, backup)
        if path == CATALOG:
            items = json.loads(text)
            for item in items:
                relative = item['thumbnail'].removeprefix('/tours/')
                if relative in known:
                    item['thumbnail'] = delivery_url(state, relative)
            text = json.dumps(items, ensure_ascii=False, indent=2) + '\n'
        else:
            folder = next(folder for folder in export_roots if path.is_relative_to(folder))
            # Runtime JSON and scripts resolve media paths from the tour entry.
            base = 'https://local/tours/' + folder.relative_to(PUBLIC).as_posix() + '/'
            def replace(match):
                value = match[2]
                parsed = urlsplit(urljoin(base, value))
                if parsed.netloc != 'local':
                    return match[0]
                relative = parsed.path.removeprefix('/tours/')
                if relative in known or any(relative.startswith(directory) for directory in roots):
                    return match[1] + delivery_url(state, relative) + match[1]
                return match[0]
            # Match exact quoted paths independently of surrounding JS apostrophes.
            for relative in known:
                if '/assets/library/image/' not in relative:
                    continue
                target = delivery_url(state, relative)
                aliases = ['/tours/' + relative]
                directory = folder.relative_to(PUBLIC).as_posix() + '/'
                if relative.startswith(directory):
                    aliases.append(relative.removeprefix(directory))
                for alias in aliases:
                    for delimiter in ['"', "'"]:
                        text = text.replace(delimiter + alias + delimiter, delimiter + target + delimiter)
            pattern = r'''(["'])([^"'\r\n]+)\1''' 
            def convert(value):
                if isinstance(value, dict):
                    return {key: convert(item) for key, item in value.items()}
                if isinstance(value, list):
                    return [convert(item) for item in value]
                if isinstance(value, str):
                    quoted = '"' + value + '"'
                    direct = re.fullmatch(pattern, quoted)
                    if direct:
                        value = replace(direct)[1:-1]
                    return re.sub(pattern, replace, value)
                return value
            if path.suffix == '.json':
                parsed_json = json.loads(text)
                converted = convert(parsed_json)
                if converted != parsed_json:
                    text = json.dumps(converted, ensure_ascii=False, indent=2) + '\n'
            else:
                text = re.sub(pattern, replace, text)
        if text != original_text:
            replacements.append((path, text))
    for path, text in replacements:
        path.write_text(text, encoding='utf8')
    state['applied'] = True
    save(state)
    print('Applied Cloudinary URLs to four XML exports and the catalogue. Local photos remain for browser verification.')


def record_browser_check(state, filename):
    report = json.loads(Path(filename).read_text(encoding='utf8'))
    catalogue = json.loads(CATALOG.read_text(encoding='utf8'))
    expected = {tour['slug'] for tour in catalogue}
    actual = {tour['slug'] for tour in report.get('tours', []) if tour.get('scenes', 0) > 0}
    if (expected != actual or report.get('failures') or report.get('localPhotos')
            or report.get('scriptErrors') or report.get('cloudImageResponses', 0) < 50):
        raise RuntimeError('Browser verification is incomplete. Local photographs are retained.')
    state['browser_verified'] = report
    save(state)
    print('Recorded browser checks for all four tours.')


def prune(state):
    if not state.get('applied') or not state.get('verified'):
        raise RuntimeError('Upload, verify and apply must complete before local cleanup.')
    if not state.get('browser_verified'):
        raise RuntimeError('Record browser verification for all four tours before local cleanup.')
    count = 0
    for photo in state['photos']:
        for tree in [PUBLIC, ROOT / 'frontend/apps/shell/dist/tours']:
            path = (tree / photo['path']).resolve()
            if not path.is_relative_to(tree.resolve()):
                raise RuntimeError('Unexpected cleanup path')
            if path.exists():
                if hashlib.sha256(path.read_bytes()).hexdigest() != photo['sha256']:
                    raise RuntimeError('Local file changed; cleanup stopped.')
                path.unlink()
                count += 1
    state['pruned'] = True
    save(state)
    print('Removed', count, 'verified local photograph copies.')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('command', choices=['plan', 'upload', 'verify', 'apply', 'browser-check', 'prune'])
    parser.add_argument('--credentials-file', default=None)
    parser.add_argument('--report')
    parser.add_argument('--limit', type=int, default=0)
    parser.add_argument('--workers', type=int, choices=range(1, 33), default=10)
    args = parser.parse_args()
    if args.command in {'plan', 'upload'}:
        auth = credentials(args.credentials_file)
        state = plan(auth)
    else:
        state = load()
    if args.command == 'upload':
        upload(state, auth, args.limit, args.workers)
        photos = [photo for photo in state['photos'] if photo.get('uploaded')]
        if len(photos) == 1:
            if not check_photo(photos[0], original=True):
                raise RuntimeError('First image failed original-byte or public CORS verification.')
            print('First image passed original SHA-256, public delivery and CORS checks.')
    elif args.command == 'verify':
        verify(state, args.workers)
    elif args.command == 'apply':
        apply(state)
    elif args.command == 'browser-check':
        if not args.report:
            parser.error('--report is required for browser-check')
        record_browser_check(state, args.report)
    elif args.command == 'prune':
        prune(state)
    print(json.dumps({'photos': len(state['photos']), 'bytes': sum(photo['bytes'] for photo in state['photos']),
                      'uploaded': sum(bool(photo.get('uploaded')) for photo in state['photos']),
                      'verified': state.get('verified'), 'applied': state.get('applied')}, ensure_ascii=False))


if __name__ == '__main__':
    try:
        main()
    except (RuntimeError, OSError) as error:
        # Only our deliberately sanitized errors are shown.
        if isinstance(error, RuntimeError):
            print(str(error))
        else:
            print('Cannot read or write migration files. Check access and retry.')
        raise SystemExit(1)
