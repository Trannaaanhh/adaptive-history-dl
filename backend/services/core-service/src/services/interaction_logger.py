"""Write a durable encoding request inside the answer transaction, without broker I/O."""
from datetime import datetime, timezone

from sqlalchemy.dialects.postgresql import insert

from src.models.encoding import InteractionEncodingState


async def request_encoding(db, interaction):
    await db.flush()  # Obtain the persisted interaction ID, not a client sequence.
    statement = insert(InteractionEncodingState).values(
        student_id=interaction.student_id, requested_through=interaction.id,
        updated_at=datetime.now(timezone.utc))
    await db.execute(statement.on_conflict_do_update(
        index_elements=['student_id'], set_={
            'requested_through': statement.excluded.requested_through,
            'updated_at': statement.excluded.updated_at,
        }))
