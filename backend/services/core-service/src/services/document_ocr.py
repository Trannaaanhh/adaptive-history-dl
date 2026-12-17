"""Local, bounded PDF OCR. No document is transmitted to a provider."""
from concurrent.futures import ThreadPoolExecutor, as_completed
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
        deadline = time.monotonic() + 3300

        def ocr_page(index):
            if time.monotonic() >= deadline:
                raise HTTPException(422, 'Tài liệu cần quá nhiều thời gian nhận dạng. Hãy chia nhỏ PDF và thử lại.')
            image = Path(folder) / f'page_{index}'
            try:
                subprocess.run(['pdftoppm', '-f', str(index+1), '-l', str(index+1),
                                '-scale-to', '1600', '-singlefile', '-png', str(source), str(image)],
                               check=True, capture_output=True, timeout=60)
                result = subprocess.run(['tesseract', str(image)+'.png', 'stdout', '-l', 'vie+eng', '--psm', '3'],
                                        check=True, capture_output=True, timeout=90,
                                        env={**os.environ, 'OMP_THREAD_LIMIT': '1'})
                return index, result.stdout.decode('utf-8').strip()
            except (subprocess.SubprocessError, OSError) as exc:
                raise HTTPException(422, f'Chưa nhận dạng được trang {index+1}. Hãy thử lại hoặc chia nhỏ PDF.') from exc
            finally:
                Path(str(image)+'.png').unlink(missing_ok=True)

        workers = min(4, max(1, os.cpu_count() or 2), max(1, len(missing)))
        with ThreadPoolExecutor(max_workers=workers) as pool:
            futures = [pool.submit(ocr_page, idx) for idx in missing]
            for future in as_completed(futures):
                index, text = future.result()
                pages[index] = text
                if progress:
                    progress(index+1, len(pages))
    return pages
