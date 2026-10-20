"""Migrate and seed before serving requests."""
import os
from pathlib import Path
import subprocess
import sys

root = Path(__file__).resolve().parents[2]
subprocess.run([sys.executable, '-m', 'alembic', 'upgrade', 'head'], check=True)
subprocess.run([sys.executable, str(root / 'scripts/seed_database.py'), '--apply'], check=True)
os.execvp('uvicorn', ['uvicorn','src.main:app','--host','0.0.0.0','--port','8000'])
