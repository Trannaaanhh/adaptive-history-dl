"""Add school onboarding without rewriting users or memberships."""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql as pg
revision='0011_school_workflows'
down_revision='0010_session_revocation'
branch_labels=None
depends_on=None

def upgrade():
    connection=op.get_bind()
    duplicates=connection.execute(sa.text('SELECT 1 FROM classroom_students GROUP BY classroom_id,student_id HAVING count(*)>1 LIMIT 1')).first()
    if duplicates:raise RuntimeError('Duplicate classroom memberships require review before migration; no records were deleted.')
    op.add_column('classrooms',sa.Column('textbook',sa.String(30),nullable=True))
    op.create_check_constraint('ck_class_textbook','classrooms',"textbook IS NULL OR textbook IN ('KNTT','CHAN_TROI','CANH_DIEU','EXTENDED')")
    op.create_unique_constraint('uq_classroom_member','classroom_students',['classroom_id','student_id'])
    for table,user_column,extra in [
        ('teacher_role_requests','user_id',[sa.Column('school_name',sa.String(200),nullable=False),sa.Column('introduction',sa.Text(),nullable=False,server_default='')]),
        ('class_join_requests','student_id',[sa.Column('classroom_id',pg.UUID(as_uuid=True),sa.ForeignKey('classrooms.id'),nullable=False)])]:
        op.create_table(table,sa.Column('id',pg.UUID(as_uuid=True),primary_key=True,server_default=sa.text('gen_random_uuid()')),
            sa.Column(user_column,pg.UUID(as_uuid=True),sa.ForeignKey('users.id'),nullable=False),*extra,
            sa.Column('status',sa.String(20),nullable=False,server_default='PENDING'),
            sa.Column('review_note',sa.Text()),sa.Column('reviewed_by',pg.UUID(as_uuid=True),sa.ForeignKey('users.id')),
            sa.Column('reviewed_at',sa.DateTime(timezone=True)),sa.Column('created_at',sa.DateTime(timezone=True),nullable=False,server_default=sa.func.now()),
            sa.CheckConstraint("status IN ('PENDING','APPROVED','REJECTED')",name='ck_'+table+'_status'))
    op.create_unique_constraint('uq_teacher_role_request','teacher_role_requests',['user_id'])
    op.create_unique_constraint('uq_class_join_request','class_join_requests',['student_id','classroom_id'])
    op.create_table('staff_assignments',sa.Column('id',pg.UUID(as_uuid=True),primary_key=True,server_default=sa.text('gen_random_uuid()')),
        sa.Column('user_id',pg.UUID(as_uuid=True),sa.ForeignKey('users.id'),nullable=False),
        sa.Column('classroom_id',pg.UUID(as_uuid=True),sa.ForeignKey('classrooms.id'),nullable=False),
        sa.Column('role_scope',sa.String(40),nullable=False,server_default='SUBJECT_TEACHER'),
        sa.Column('subject_code',sa.String(30),nullable=False,server_default='HISTORY'),
        sa.Column('academic_year',sa.String(20),nullable=False),sa.Column('is_active',sa.Boolean(),nullable=False,server_default=sa.true()),
        sa.Column('created_at',sa.DateTime(timezone=True),nullable=False,server_default=sa.func.now()),
        sa.CheckConstraint("role_scope='SUBJECT_TEACHER' AND subject_code='HISTORY'",name='ck_phase_one_staff_scope'))
    op.create_index('uq_active_history_assignment','staff_assignments',['classroom_id','academic_year','subject_code'],unique=True,postgresql_where=sa.text('is_active'))
    op.create_index('ix_staff_user','staff_assignments',['user_id','is_active'])
    connection.execute(sa.text('INSERT INTO staff_assignments(user_id,classroom_id,academic_year) SELECT teacher_id,id,school_year FROM classrooms'))

def downgrade():
    raise RuntimeError('Restore a reviewed backup; onboarding and assignment history must not be silently deleted.')
