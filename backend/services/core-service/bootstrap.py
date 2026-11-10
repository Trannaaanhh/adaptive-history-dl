"""Apply migrations before serving; optionally seed from local operator files."""
import os
from pathlib import Path
import subprocess
import sys

root = Path(__file__).resolve().parents[2]
subprocess.run([sys.executable, '-m', 'alembic', 'upgrade', 'head'], check=True)
if os.getenv('SEED_ON_STARTUP', 'false').lower() == 'true':
    seed_script = root / 'scripts/seed_database.py'
    if not seed_script.is_file():
        raise RuntimeError('SEED_ON_STARTUP requires the local seed script and dataset. '
                           'Mount or copy them into the container before enabling seeding.')
    subprocess.run([sys.executable, str(seed_script), '--apply'], check=True)
os.execvp('uvicorn', ['uvicorn','src.main:app','--host','0.0.0.0','--port',os.getenv('PORT', '8000')])
