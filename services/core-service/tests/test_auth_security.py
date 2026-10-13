import asyncio
import unittest
from types import SimpleNamespace
from uuid import uuid4

from fastapi import HTTPException
from fastapi.security import HTTPAuthorizationCredentials

from src.api.v1.auth import issue_tokens, refresh
from src.core.security import (
    create_access_token, create_refresh_token, decode_token, get_current_user,
    get_password_hash, hash_token, require_roles, verify_password,
)
from src.models.entities import UserRefreshToken
from src.schemas.dtos import RefreshRequest
from datetime import datetime, timedelta, timezone


class FakeDB:
    def __init__(self, user):
        self.user = user
        self.added = []
        self.commits = 0

    async def get(self, _model, _id):
        return self.user

    def add(self, value):
        self.added.append(value)

    async def commit(self):
        self.commits += 1

    async def flush(self):
        pass

    async def execute(self, _query):
        record = self.added[0] if self.added and not self.added[0].is_revoked else None
        return SimpleNamespace(scalar_one_or_none=lambda: record)


class AuthSecurityTests(unittest.TestCase):
    def setUp(self):
        self.user = SimpleNamespace(id=uuid4(), role="STUDENT", is_active=True, status="ACTIVE")
        self.db = FakeDB(self.user)

    def test_password_and_token_types(self):
        password_hash = get_password_hash("History2026")
        self.assertTrue(verify_password("History2026", password_hash))
        self.assertFalse(verify_password("Wrong2026", password_hash))
        access = create_access_token(str(self.user.id))
        refresh = create_refresh_token(str(self.user.id))
        self.assertEqual(decode_token(access)["type"], "access")
        self.assertEqual(decode_token(refresh)["type"], "refresh")
        self.assertNotEqual(refresh, create_refresh_token(str(self.user.id)))
        self.assertNotEqual(hash_token(refresh), refresh)

    def test_refresh_is_stored_as_hash(self):
        tokens = asyncio.run(issue_tokens(self.user, self.db))
        self.assertEqual(self.db.commits, 1)
        self.assertEqual(self.db.added[0].token_hash, hash_token(tokens["refresh_token"]))

    def test_refresh_rotates_and_replay_is_rejected(self):
        old = create_refresh_token(str(self.user.id))
        record = UserRefreshToken(user_id=self.user.id, token_hash=hash_token(old), is_revoked=False, expires_at=datetime.now(timezone.utc) + timedelta(days=1))
        self.db.add(record)
        fresh = asyncio.run(refresh(RefreshRequest(refresh_token=old), self.db))
        self.assertTrue(record.is_revoked)
        self.assertNotEqual(fresh["refresh_token"], old)
        self.assertEqual(self.db.added[1].token_hash, hash_token(fresh["refresh_token"]))
        with self.assertRaises(HTTPException) as replay:
            asyncio.run(refresh(RefreshRequest(refresh_token=old), self.db))
        self.assertEqual(replay.exception.status_code, 401)

    def test_access_required_and_locked_user_rejected(self):
        access = HTTPAuthorizationCredentials(scheme="Bearer", credentials=create_access_token(str(self.user.id)))
        self.assertEqual(asyncio.run(get_current_user(access, self.db)), self.user)
        refresh = HTTPAuthorizationCredentials(scheme="Bearer", credentials=create_refresh_token(str(self.user.id)))
        with self.assertRaises(HTTPException) as denied:
            asyncio.run(get_current_user(refresh, self.db))
        self.assertEqual(denied.exception.status_code, 401)
        self.user.status = "LOCKED"
        with self.assertRaises(HTTPException) as locked:
            asyncio.run(get_current_user(access, self.db))
        self.assertEqual(locked.exception.status_code, 401)

    def test_admin_role_required(self):
        check = require_roles("ADMIN")
        with self.assertRaises(HTTPException) as denied:
            asyncio.run(check(self.user))
        self.assertEqual(denied.exception.status_code, 403)
        self.user.role = "ADMIN"
        self.assertEqual(asyncio.run(check(self.user)), self.user)


if __name__ == "__main__":
    unittest.main()
