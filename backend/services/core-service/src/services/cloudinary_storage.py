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
    # Accept the SDK connection URI when individual environment variables are absent.
    if not any(values.values()) and os.getenv('CLOUDINARY_URL'):
        try:
            uri = urllib.parse.urlsplit(os.environ['CLOUDINARY_URL'].strip())
            if uri.scheme == 'cloudinary':
                values = dict(cloud_name=uri.hostname or '',
                              api_key=urllib.parse.unquote(uri.username or ''),
                              api_secret=urllib.parse.unquote(uri.password or ''))
        except ValueError:
            raise StorageError('Cloudinary is not configured') from None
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
    """Only the backend consumes signed URLs. Verify original bytes on either route."""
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
        try:
            response = opener.open(url, timeout=25)
        except urllib.error.HTTPError as failure:
            failure.close()
            if failure.code not in (400, 401, 403, 404):
                raise
            # Some accounts reject the download API. Request the authenticated
            # original through the signed CDN path without image transformations.
            signed, _ = cloudinary.utils.cloudinary_url(
                reference['public_id'], format=reference['format'],
                version=reference['version'], type='authenticated', resource_type='image',
                secure=True, sign_url=True, **credentials())
            target = urllib.parse.urlsplit(signed)
            prefix = f"/{reference['cloud_name']}/image/authenticated/s--"
            if target.scheme != 'https' or target.netloc != 'res.cloudinary.com' or not target.path.startswith(prefix):
                raise StorageError('Unexpected image origin')
            response = opener.open(signed, timeout=25)
        with response as stream:
            data = stream.read(MAX_REFERENCE_BYTES + 1)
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
