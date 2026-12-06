"""Compatibility imports for curriculum endpoints; use the shared session guard."""
from src.core.security import get_current_user, require_role as workspace_role


def require_role(*roles: str):
    return workspace_role(list(roles))
