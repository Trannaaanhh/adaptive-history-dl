"""Allow class codes containing the full class name and school year."""
from alembic import op

revision = '0024_class_code_length'
down_revision = '0023_notification_delivery'
branch_labels = None
depends_on = None


def upgrade():
    op.execute('ALTER TABLE classrooms ALTER COLUMN class_code TYPE varchar(20)')


def downgrade():
    connection = op.get_bind()
    too_long = connection.exec_driver_sql('SELECT EXISTS(SELECT 1 FROM classrooms WHERE length(class_code) > 10)').scalar()
    if too_long:
        raise RuntimeError('Cannot shorten class codes while codes longer than 10 characters exist')
    op.execute('ALTER TABLE classrooms ALTER COLUMN class_code TYPE varchar(10)')
