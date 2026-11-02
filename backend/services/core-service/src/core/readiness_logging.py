"""Log dependency failures without exposing URLs, credentials or exception text."""
import logging
import re
import time

logger = logging.getLogger('uvicorn.error')
_last = {}


def log_dependency_failure(dependency, error):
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
    logger.warning('Readiness failed: dependency=%s error_type=%s sqlstate=%s', dependency, kind, code)
