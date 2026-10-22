"""Startup must never overwrite content unless an operator explicitly enables seed."""
from pathlib import Path
import os
import runpy
import subprocess

import pytest


@pytest.mark.parametrize('value,seeds', [(None, False), ('false', False), ('true', True)])
def test_seed_is_explicit_opt_in(monkeypatch, value, seeds):
    calls = []
    monkeypatch.delenv('SEED_ON_STARTUP', raising=False)
    if value is not None:
        monkeypatch.setenv('SEED_ON_STARTUP', value)
    monkeypatch.setattr(subprocess, 'run', lambda args, **kwargs: calls.append(args))
    monkeypatch.setattr(os, 'execvp', lambda executable, args: calls.append(args))
    runpy.run_path(str(Path(__file__).resolve().parents[1] / 'bootstrap.py'), run_name='__main__')
    assert calls[0][-3:] == ['alembic', 'upgrade', 'head']
    assert any('--apply' in call for call in calls) is seeds
    assert calls[-1][0] == 'uvicorn'
