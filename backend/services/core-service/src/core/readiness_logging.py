"""Log dependency failures without exposing URLs, credentials or exception text."""
import logging
import re
import time
from urllib.parse import urlsplit, unquote

logger = logging.getLogger('uvicorn.error')
_last = {}


def log_dependency_failure(dependency, error, connection_url=None):
    original = getattr(error, 'orig', None) or error
    kind = type(original).__name__
    raw_code = getattr(original, 'sqlstate', None) or getattr(original, 'pgcode', None)
    code = str(raw_code) if raw_code and re.fullmatch(r'[A-Z0-9]{5}', str(raw_code)) else '-'
    signature = (kind, code)
    now = time.monotonic()
    previous = _last.get(dependency)
    if previous and previous[0] == signature and now - previous[1] < 30:
        return
    _last[dependency] = (signature, now)
    detail = '-'
    # Redis server replies identify ACL/SELECT errors that the class alone hides.
    # Never print connection URLs or passwords, even if a reply includes them.
    if dependency == 'redis' and any(base.__name__ == 'ResponseError' for base in type(original).__mro__):
        detail = str(original)
        if connection_url:
            detail = detail.replace(connection_url, '[REDACTED]')
            try:
                password = urlsplit(connection_url).password
                for secret in (password, unquote(password or '')):
                    if secret:
                        detail = detail.replace(secret, '[REDACTED]')
            except ValueError:
                detail = '[server detail omitted: invalid Redis URL]'
        detail = re.sub(r'rediss?://[^\s]+', '[REDACTED_URL]', detail)
        detail = detail.replace('\r', ' ').replace('\n', ' ')[:250]
    logger.warning('Readiness failed: dependency=%s error_type=%s sqlstate=%s detail=%s', dependency, kind, code, detail)
