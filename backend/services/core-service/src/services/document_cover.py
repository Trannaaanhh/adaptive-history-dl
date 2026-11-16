"""Small source previews; bounded in-process cache contains only JPEGs."""
from collections import OrderedDict
from io import BytesIO
from pathlib import Path
from threading import Lock
from tempfile import TemporaryDirectory
from zipfile import ZipFile
import subprocess
import re
import os
import tempfile
import time
import asyncio
import weakref

ROOT=Path(tempfile.gettempdir())/'history-document-cache-v1'
_locks=weakref.WeakValueDictionary()

def document_lock(checksum):
    lock=_locks.get(checksum)
    if lock is None:
        lock=asyncio.Lock();_locks[checksum]=lock
    return lock

def cached_file(checksum,part):
    if not re.fullmatch(r'[a-f0-9]{64}',checksum):raise ValueError('Invalid checksum')
    if not re.fullmatch(r'(source|page-[0-9]+\.jpg)',part):raise ValueError('Invalid cache part')
    ROOT.mkdir(exist_ok=True)
    return ROOT/(checksum+'-'+part)

def cached(checksum,part):
    path=cached_file(checksum,part)
    try:
        data=path.read_bytes();os.utime(path,None);return data
    except FileNotFoundError:return None

def store(checksum,part,data):
    path=cached_file(checksum,part)
    temporary=path.with_suffix('.'+str(time.time_ns())+'.tmp')
    try:
        temporary.write_bytes(data);temporary.replace(path)
        files=sorted((p for p in ROOT.iterdir() if not p.name.endswith('.tmp')),key=lambda p:p.stat().st_mtime)
        total=sum(p.stat().st_size for p in files)
        for old in files:
            if total<=256*1024*1024:break
            if old==path:continue
            size=old.stat().st_size;old.unlink(missing_ok=True);total-=size
    except FileNotFoundError:pass
    finally:temporary.unlink(missing_ok=True)

from PIL import Image

_cache=OrderedDict()
_lock=Lock()

def cover(checksum,filename,raw,page=0):
    disk=cached(checksum,f'page-{page}.jpg')
    if disk is not None:return disk
    source_checksum=checksum
    checksum=(checksum,page)
    with _lock:
        if checksum in _cache:
            _cache.move_to_end(checksum)
            return _cache[checksum]
        try:
            suffix=Path(filename).suffix.lower()
            if suffix=='.pdf':
                with TemporaryDirectory(prefix='history-cover-') as folder:
                    source=Path(folder)/'source.pdf';source.write_bytes(raw)
                    target=Path(folder)/'cover'
                    subprocess.run(['pdftoppm','-f',str(max(1,page)),'-l',str(max(1,page)),'-singlefile','-scale-to',('1600' if page else '600'),'-jpeg',str(source),str(target)],check=True,capture_output=True,timeout=20)
                    image=Image.open(str(target)+'.jpg');image.load()
            elif suffix=='.docx':
                with ZipFile(BytesIO(raw)) as archive:
                    name=next((n for n in ('docProps/thumbnail.jpeg','docProps/thumbnail.png') if n in archive.namelist()),None)
                    if not name:return None
                    if archive.getinfo(name).file_size>5_000_000:return None
                    image=Image.open(BytesIO(archive.read(name)));image.load()
            else:return None
            image.thumbnail((1600,2200) if page else (600,800))
            output=BytesIO();image.convert('RGB').save(output,format='JPEG',quality=82)
            result=output.getvalue()
        except (OSError,ValueError,subprocess.SubprocessError):
            return None
        store(source_checksum,f'page-{page}.jpg',result)
        _cache[checksum]=result
        while len(_cache)>32:_cache.popitem(last=False)
        return result
