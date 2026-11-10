"""Ownership, teaching scope and atomic draft/version writes."""
from copy import deepcopy
from uuid import uuid4

from fastapi import HTTPException
from pydantic import ValidationError
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError

from src.models.curriculum import Lesson
from src.models.lesson_plans import LessonPlan, LessonPlanVersion, now
from src.schemas.lesson_plans import LessonPlanSnapshot
from src.services.school import owned_class, teaching_class_ids


class LessonPlanService:
    def __init__(self, db, user):
        self.db = db
        self.user = user

    async def get(self, plan_id, lock=False):
        query = select(LessonPlan).where(LessonPlan.id == plan_id, LessonPlan.owner_id == self.user.id)
        plan = await self.db.scalar(query)
        if plan is None:
            raise HTTPException(404, 'Không tìm thấy giáo án của bạn')
        # Follow existing staff-assignment writes: lock the classroom first.
        await owned_class(self.db, self.user, plan.classroom_id, lock=lock)
        if lock:
            # A staff change may have committed while this request waited for
            # the classroom lock. Recheck using a new READ COMMITTED snapshot.
            await owned_class(self.db, self.user, plan.classroom_id)
            plan = await self.db.scalar(query.with_for_update().execution_options(populate_existing=True))
        return plan

    async def check_lesson(self, lesson_id):
        # A curriculum Lesson, never a HistoricalTopic/CAT concept.
        if await self.db.get(Lesson, lesson_id) is None:
            raise HTTPException(404, 'Bài học chương trình không tồn tại')

    async def list(self, classroom_id=None, lesson_id=None, limit=20, offset=0, q=''):
        if classroom_id is not None:
            await owned_class(self.db, self.user, classroom_id)
        conditions = [LessonPlan.owner_id == self.user.id,
                      LessonPlan.classroom_id.in_(teaching_class_ids(self.user.id))]
        if classroom_id is not None:
            conditions.append(LessonPlan.classroom_id == classroom_id)
        if lesson_id is not None:
            conditions.append(LessonPlan.lesson_id == lesson_id)
        if q.strip():
            conditions.append(LessonPlan.title.icontains(q.strip(), autoescape=True))
        total = await self.db.scalar(select(func.count()).select_from(LessonPlan).where(*conditions))
        items = (await self.db.scalars(select(LessonPlan).where(*conditions).order_by(
            LessonPlan.updated_at.desc(), LessonPlan.id.desc()).limit(limit).offset(offset))).all()
        return {'items': items, 'total': total, 'limit': limit, 'offset': offset}

    def snapshot(self, plan):
        return LessonPlanSnapshot.model_validate(plan).model_dump(mode='json')

    def add_version(self, plan, action, note='', restored_from_version=None):
        self.db.add(LessonPlanVersion(
            plan_id=plan.id, version=plan.revision, snapshot=self.snapshot(plan),
            action=action, note=note, restored_from_version=restored_from_version, created_by=self.user.id,
        ))

    async def commit(self):
        try:
            await self.db.commit()
        except IntegrityError as exc:
            await self.db.rollback()
            state = getattr(exc.orig, 'sqlstate', None) or getattr(exc.orig, 'pgcode', None)
            if state in ('23503', '23505'):
                raise HTTPException(409, 'Dữ liệu liên quan hoặc phiên bản đã thay đổi; tải lại trước khi lưu') from exc
            raise

    async def create(self, payload):
        await owned_class(self.db, self.user, payload.classroom_id, lock=True)
        await owned_class(self.db, self.user, payload.classroom_id)
        await self.check_lesson(payload.lesson_id)
        values = payload.model_dump(exclude={'content'})
        values['content'] = payload.content.model_dump(mode='json')
        plan = LessonPlan(id=uuid4(), owner_id=self.user.id, revision=1, **values)
        self.db.add(plan)
        self.add_version(plan, 'CREATED')
        await self.commit()
        return plan

    @staticmethod
    def check_revision(plan, revision):
        if plan.revision != revision:
            raise HTTPException(409, 'Giáo án đã thay đổi; tải lại trước khi lưu')

    async def update(self, plan_id, payload):
        plan = await self.get(plan_id, lock=True)
        self.check_revision(plan, payload.revision)
        changes = payload.model_dump(mode='json', exclude_unset=True, exclude={'revision', 'note'})
        # Validate the merged state, including cross-field duration constraints.
        try:
            snapshot = LessonPlanSnapshot.model_validate({**self.snapshot(plan), **changes})
        except ValidationError as exc:
            raise HTTPException(422, 'Nội dung hoặc tổng thời lượng hoạt động không hợp lệ') from exc
        await self.check_lesson(snapshot.lesson_id)
        self.apply_snapshot(plan, snapshot)
        self.add_version(plan, 'UPDATED', payload.note)
        await self.commit()
        return plan

    @staticmethod
    def apply_snapshot(plan, snapshot):
        values = snapshot.model_dump(mode='json')
        values['lesson_id'] = snapshot.lesson_id
        for field, value in values.items():
            setattr(plan, field, deepcopy(value))
        plan.revision += 1
        plan.updated_at = now()

    async def versions(self, plan_id, limit=20, offset=0):
        await self.get(plan_id)
        query = select(LessonPlanVersion).where(LessonPlanVersion.plan_id == plan_id)
        total = await self.db.scalar(select(func.count()).select_from(LessonPlanVersion).where(
            LessonPlanVersion.plan_id == plan_id))
        items = (await self.db.scalars(query.order_by(LessonPlanVersion.version.desc()).limit(limit).offset(offset))).all()
        return {'items': items, 'total': total, 'limit': limit, 'offset': offset}

    async def find_version(self, plan_id, version):
        item = await self.db.scalar(select(LessonPlanVersion).where(
            LessonPlanVersion.plan_id == plan_id, LessonPlanVersion.version == version))
        if item is None:
            raise HTTPException(404, 'Phiên bản giáo án không tồn tại')
        return item

    async def version(self, plan_id, version):
        await self.get(plan_id)
        return await self.find_version(plan_id, version)

    async def restore(self, plan_id, version, payload):
        plan = await self.get(plan_id, lock=True)
        self.check_revision(plan, payload.revision)
        source = await self.find_version(plan.id, version)
        snapshot = LessonPlanSnapshot.model_validate(source.snapshot)
        await self.check_lesson(snapshot.lesson_id)
        self.apply_snapshot(plan, snapshot)
        self.add_version(plan, 'RESTORED', payload.note, restored_from_version=source.version)
        await self.commit()
        return plan
