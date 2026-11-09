"""Protected image storage. No image bytes in PostgreSQL or URLs from user input.

Credentials are read from environment only. Never log SDK exceptions, signed
URLs, API credentials, request/response bodies or image contents.
"""
import hashlib
import io
import os
import re
import time
import urllib.error
import urllib.parse
import urllib.request


PREFIX = 'adaptive-history/visual/'
MAX_REFERENCE_BYTES = 12 * 1024 * 1024


class StorageError(RuntimeError):
    pass


def credentials():
    values = {key: os.getenv('CLOUDINARY_' + key.upper(), '').strip() for key in ('cloud_name', 'api_key', 'api_secret')}
    if not re.fullmatch(r'[a-zA-Z0-9_-]{1,100}', values['cloud_name']) or not values['api_key'] or not values['api_secret']:
        raise StorageError('Cloudinary is not configured')
    return values


def configured():
    try: credentials(); return True
    except StorageError: return False


def validate_reference(reference, expected_sha=None):
    if not isinstance(reference, dict): raise StorageError('Invalid image reference')
    required = {'cloud_name', 'asset_id', 'public_id', 'version', 'format', 'resource_type', 'delivery_type', 'sha256'}
    if not required <= reference.keys(): raise StorageError('Incomplete image reference')
    if reference['cloud_name'] != credentials()['cloud_name']: raise StorageError('Cloudinary environment mismatch')
    checksum = reference['sha256']
    if not re.fullmatch('[0-9a-f]{64}', str(checksum)) or (expected_sha and checksum != expected_sha):
        raise StorageError('Image reference checksum mismatch')
    if reference['public_id'] != PREFIX + checksum or reference['resource_type'] != 'image' or reference['delivery_type'] != 'authenticated':
        raise StorageError('Image reference outside protected visual storage')
    if reference['format'] not in ('jpg', 'jpeg', 'png', 'webp') or not str(reference['version']).isdigit() or not reference['asset_id']:
        raise StorageError('Unsupported image reference')
    return reference


class _TrustedRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, request, fp, code, message, headers, newurl):
        parsed = urllib.parse.urlsplit(newurl)
        if parsed.scheme != 'https' or parsed.hostname not in ('api.cloudinary.com', 'res.cloudinary.com') or parsed.username or parsed.password:
            raise StorageError('Untrusted image redirect')
        return super().redirect_request(request, fp, code, message, headers, newurl)


def download(reference, expected_sha=None):
    """Short-lived signed origin download is consumed by backend, never exposed."""
    reference = validate_reference(reference, expected_sha)
    try:
        import cloudinary.utils
        url = cloudinary.utils.private_download_url(reference['public_id'], reference['format'],
            resource_type='image', type='authenticated', expires_at=int(time.time()) + 90,
            attachment=False, secure=True, **credentials())
        parsed = urllib.parse.urlsplit(url)
        if parsed.scheme != 'https' or parsed.hostname != 'api.cloudinary.com':
            raise StorageError('Unexpected image origin')
        opener = urllib.request.build_opener(_TrustedRedirect())
        with opener.open(url, timeout=25) as response:
            data = response.read(MAX_REFERENCE_BYTES + 1)
        if not data or len(data) > MAX_REFERENCE_BYTES:
            raise StorageError('Reference image size invalid')
        if hashlib.sha256(data).hexdigest() != reference['sha256']:
            raise StorageError('Remote original image checksum differs')
        return data
    except StorageError: raise
    except urllib.error.HTTPError as error:
        raise StorageError('Cloudinary image unavailable (HTTP ' + str(error.code) + ')') from None
    except Exception:
        raise StorageError('Cloudinary image unavailable') from None


def upload(data, expected_sha=None):
    checksum = hashlib.sha256(data).hexdigest()
    if expected_sha and checksum != expected_sha: raise StorageError('Upload source checksum mismatch')
    if not data or len(data) > MAX_REFERENCE_BYTES: raise StorageError('Upload image size invalid')
    try:
        import cloudinary.uploader
        result = cloudinary.uploader.upload(io.BytesIO(data), resource_type='image', type='authenticated',
            public_id=PREFIX + checksum, overwrite=False, unique_filename=False,
            context={'original_sha256': checksum}, timeout=40, **credentials())
        reference = dict(cloud_name=credentials()['cloud_name'], asset_id=result['asset_id'], public_id=result['public_id'],
                         version=result['version'], format=result['format'], resource_type=result['resource_type'],
                         delivery_type=result['type'], sha256=checksum, bytes=int(result.get('bytes', len(data))))
        validate_reference(reference, checksum)
        # Includes retry/existing asset: never trust a colliding public_id blindly.
        download(reference, checksum)
        return reference
    except StorageError: raise
    except Exception:
        raise StorageError('Cloudinary upload failed; credentials/quota/network need checking') from None
