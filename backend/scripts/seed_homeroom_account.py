"""Explicit local homeroom account seed; keeps existing passwords and duties."""
import asyncio
import json
import os
import sys
from pathlib import Path
from uuid import uuid5, NAMESPACE_URL

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'services/core-service'))
from sqlalchemy import select
import src.models
from src.core.database import AsyncSessionLocal, engine
from src.core.security import get_password_hash
from src.models.user import User, Classroom
from src.models.school import StaffAssignment
from src.services.notifications import staff_assigned
from src.services.workspaces import roles_for


async def main():
    password = os.environ.get('HOMEROOM_SEED_PASSWORD')
    if not password:
        raise SystemExit('Set HOMEROOM_SEED_PASSWORD for the new account.')
    username = 'giaovien_chunhiem'
    user_id = uuid5(NAMESPACE_URL, 'adaptive-history:homeroom-account:v1')
    async with AsyncSessionLocal() as db:
        async with db.begin():
            room = await db.scalar(select(Classroom).where(Classroom.name.like('%12A1%')).with_for_update())
            if room is None:
                raise RuntimeError('No existing 12A1 classroom.')
            user = await db.scalar(select(User).where(User.username == username))
            if user is not None and (user.id != user_id or user.role != 'TEACHER'):
                raise RuntimeError('Username already belongs to another account.')
            if user is None:
                user = User(id=user_id, username=username, email='giaovien_chunhiem@example.com',
                    full_name='Giáo viên chủ nhiệm 12A1', role='TEACHER',
                    password_hash=get_password_hash(password), is_active=True, is_verified=True,
                    profile_completed=True, status='ACTIVE', permissions={})
                db.add(user)
                await db.flush()
            duty = await db.scalar(select(StaffAssignment).where(
                StaffAssignment.classroom_id == room.id, StaffAssignment.academic_year == room.school_year,
                StaffAssignment.role_scope == 'HOMEROOM_TEACHER', StaffAssignment.is_active.is_(True)))
            if duty is not None and duty.user_id != user.id:
                raise RuntimeError('Class already has a homeroom teacher; keeping existing duty.')
            if duty is None:
                duty = StaffAssignment(user_id=user.id, classroom_id=room.id,
                    academic_year=room.school_year, role_scope='HOMEROOM_TEACHER', is_active=True)
                db.add(duty)
                await staff_assigned(db, duty, room)
            roles = await roles_for(db, user)
        print(json.dumps({'username':username, 'classroom':room.name, 'academic_year':room.school_year,
            'roles':roles}, ensure_ascii=False))
    await engine.dispose()


if __name__ == '__main__':
    asyncio.run(main())
