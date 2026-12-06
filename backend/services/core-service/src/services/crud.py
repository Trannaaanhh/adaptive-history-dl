from sqlalchemy import select
from sqlalchemy.exc import IntegrityError


class ServiceError(Exception):
    def __init__(self, status_code: int, message: str):
        self.status_code = status_code
        self.message = message


class CurriculumService:
    model = None
    parent_model = None
    parent_field = None
    child_model = None
    child_field = None

    def __init__(self, db):
        self.db = db

    async def get(self, item_id):
        item = await self.db.get(self.model, item_id)
        if item is None:
            raise ServiceError(404, f"{self.model.__name__} not found")
        return item

    async def check_parent(self, parent_id):
        if await self.db.get(self.parent_model, parent_id) is None:
            raise ServiceError(404, f"{self.parent_model.__name__} not found")

    async def list(self, parent_id=None):
        query = select(self.model)
        if parent_id is not None:
            await self.check_parent(parent_id)
            query = query.where(getattr(self.model, self.parent_field) == parent_id)
        result = await self.db.execute(query.order_by(self.model.order_index, self.model.code, self.model.id))
        return result.scalars().all()

    async def check_duplicate(self, values, exclude_id=None):
        query = select(self.model.id).where(self.model.code == values["code"])
        if self.parent_field:
            query = query.where(getattr(self.model, self.parent_field) == values[self.parent_field])
        if exclude_id is not None:
            query = query.where(self.model.id != exclude_id)
        if (await self.db.execute(query.limit(1))).first():
            raise ServiceError(409, f"{self.model.__name__} code already exists in this scope")

    async def commit(self, parent_id=None):
        try:
            await self.db.commit()
        except IntegrityError as exc:
            await self.db.rollback()
            # PostgreSQL SQLSTATE, with SQLite equivalent for isolated tests.
            state = getattr(exc.orig, "sqlstate", None) or getattr(exc.orig, "pgcode", None)
            sqlite_name = getattr(exc.orig, "sqlite_errorname", None)
            if state == "23505" or sqlite_name == "SQLITE_CONSTRAINT_UNIQUE":
                raise ServiceError(409, f"{self.model.__name__} code already exists in this scope") from exc
            if state == "23503" or sqlite_name == "SQLITE_CONSTRAINT_FOREIGNKEY":
                if self.parent_field and parent_id is not None:
                    await self.check_parent(parent_id)
                raise ServiceError(409, "Related data changed; reload and retry") from exc
            raise

    async def create(self, payload, **server_fields):
        values = payload.model_dump()
        if self.parent_field:
            await self.check_parent(values[self.parent_field])
        await self.check_duplicate(values)
        item = self.model(**values, **server_fields)
        self.db.add(item)
        await self.commit(values.get(self.parent_field))
        await self.db.refresh(item)
        return item

    async def update(self, item_id, payload):
        item = await self.get(item_id)
        changes = payload.model_dump(exclude_unset=True)
        values = {"code": changes.get("code", item.code)}
        if self.parent_field:
            values[self.parent_field] = changes.get(self.parent_field, getattr(item, self.parent_field))
            await self.check_parent(values[self.parent_field])
        await self.check_duplicate(values, item.id)
        for field, value in changes.items():
            setattr(item, field, value)
        await self.commit(values.get(self.parent_field))
        await self.db.refresh(item)
        return item

    async def delete(self, item_id):
        item = await self.get(item_id)
        if self.child_model:
            children = select(self.child_model.id).where(getattr(self.child_model, self.child_field) == item.id).limit(1)
            if (await self.db.execute(children)).first():
                raise ServiceError(409, f"Cannot delete {self.model.__name__}: it still contains {self.child_model.__name__} records")
        await self.db.delete(item)
        await self.commit()


def literal_search(value: str) -> str:
    """Build a bound LIKE pattern: %, _ and backslash are user text."""
    return '%' + value.strip().replace('\\', '\\\\').replace('%', '\\%').replace('_', '\\_') + '%'
