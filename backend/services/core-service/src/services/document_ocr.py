"""Local, bounded PDF OCR. No document is transmitted to a provider."""
import os
import subprocess
import tempfile
import time
from pathlib import Path
from fastapi import HTTPException


def recognize_pdf(raw, pages, missing, progress=None):
    with tempfile.TemporaryDirectory(prefix='history-ocr-') as folder:
        source = Path(folder) / 'source.pdf'
        source.write_bytes(raw)
        deadline=time.monotonic()+3300
        for index in missing:
            if time.monotonic()>=deadline:
                raise HTTPException(422, 'Tài liệu cần quá nhiều thời gian nhận dạng. Hãy chia nhỏ PDF và thử lại.')
            image = Path(folder) / 'page'
            try:
                subprocess.run(['pdftoppm', '-f', str(index+1), '-l', str(index+1),
                                '-scale-to', '2400', '-singlefile', '-png', str(source), str(image)],
                               check=True, capture_output=True, timeout=60)
                result = subprocess.run(['tesseract', str(image)+'.png', 'stdout', '-l', 'vie+eng', '--psm', '3'],
                                        check=True, capture_output=True, timeout=90,
                                        env={**os.environ, 'OMP_THREAD_LIMIT': '1'})
                pages[index] = result.stdout.decode('utf-8').strip()
                Path(str(image)+'.png').unlink(missing_ok=True)
                if sum(len(p) for p in pages) > 500_000:
                    raise HTTPException(413, 'Văn bản vượt 500.000 ký tự; hãy chia tài liệu.')
                if progress:
                    progress(index+1, len(pages))
            except (subprocess.SubprocessError, OSError) as exc:
                raise HTTPException(422, f'Chưa nhận dạng được trang {index+1}. Hãy thử lại hoặc chia nhỏ PDF.') from exc
    return pages
