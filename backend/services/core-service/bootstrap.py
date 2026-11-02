"""Apply additive migrations before serving; seeding is an explicit operator action."""
import os
from pathlib import Path
import subprocess
import sys

root = Path(__file__).resolve().parents[2]
subprocess.run([sys.executable, '-m', 'alembic', 'upgrade', 'head'], check=True)
if os.getenv('SEED_ON_STARTUP', 'false').lower() == 'true':
    subprocess.run([sys.executable, str(root / 'scripts/seed_database.py'), '--apply'], check=True)
port = int(os.getenv('PORT', '8000'))
if not 1 <= port <= 65535:
    raise ValueError('PORT must be between 1 and 65535')
os.execvp('uvicorn', ['uvicorn','src.main:app','--host','0.0.0.0','--port',str(port)])
