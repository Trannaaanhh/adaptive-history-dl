"""Scoped staff workspaces, consent-based family links and shared draft review."""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID, JSONB
revision='0012_school_workspaces'
down_revision='0011_school_workflows'
branch_labels=None
depends_on=None

def upgrade():
    # The baseline DDL uses a named check; discover it for restored schemas too.
    for constraint in sa.inspect(op.get_bind()).get_check_constraints('users'):
        if 'role' in constraint['sqltext']:
            op.drop_constraint(constraint['name'],'users',type_='check')
    op.create_check_constraint('ck_user_identity_role','users',"role IN ('STUDENT','TEACHER','ADMIN','PARENT')")
    op.drop_constraint('ck_phase_one_staff_scope','staff_assignments',type_='check')
    op.create_check_constraint('ck_staff_scope','staff_assignments',"role_scope IN ('SUBJECT_TEACHER','HOMEROOM_TEACHER','HEAD_OF_DEPARTMENT') AND subject_code='HISTORY'")
    op.drop_index('uq_active_history_assignment',table_name='staff_assignments')
    op.create_index('uq_active_history_assignment','staff_assignments',['classroom_id','academic_year','subject_code','role_scope'],unique=True,postgresql_where=sa.text('is_active'))
    # No user roles or existing content are rewritten.
    op.create_table('student_link_pins',sa.Column('student_id',UUID(),sa.ForeignKey('users.id'),primary_key=True),
        sa.Column('code',sa.String(40),nullable=False,unique=True),sa.Column('pin_hash',sa.String(255),nullable=False),
        sa.Column('expires_at',sa.DateTime(timezone=True),nullable=False),sa.Column('used_at',sa.DateTime(timezone=True)))
    op.create_table('parent_link_attempts',sa.Column('user_id',UUID(),sa.ForeignKey('users.id'),primary_key=True),
        sa.Column('failures',sa.Integer(),nullable=False,server_default='0'),sa.Column('window_at',sa.DateTime(timezone=True),nullable=False,server_default=sa.func.now()))
    op.create_table('parent_student_links',sa.Column('id',UUID(),primary_key=True),
        sa.Column('parent_id',UUID(),sa.ForeignKey('users.id'),nullable=False),sa.Column('student_id',UUID(),sa.ForeignKey('users.id'),nullable=False),
        sa.Column('classroom_id',UUID(),sa.ForeignKey('classrooms.id'),nullable=False),sa.Column('relationship',sa.String(30),nullable=False),
        sa.Column('status',sa.String(20),nullable=False,server_default='PENDING'),sa.Column('review_note',sa.Text()),
        sa.Column('reviewed_by',UUID(),sa.ForeignKey('users.id')),sa.Column('created_at',sa.DateTime(timezone=True),nullable=False,server_default=sa.func.now()),
        sa.UniqueConstraint('parent_id','student_id'),sa.CheckConstraint("parent_id <> student_id AND status IN ('PENDING','APPROVED','REJECTED','REVOKED')",name='ck_parent_link'))
    op.create_index('ix_parent_links_student','parent_student_links',['student_id','status'])
    op.create_table('school_notices',sa.Column('id',UUID(),primary_key=True),
        sa.Column('classroom_id',UUID(),sa.ForeignKey('classrooms.id'),nullable=False),sa.Column('author_id',UUID(),sa.ForeignKey('users.id'),nullable=False),
        sa.Column('student_id',UUID(),sa.ForeignKey('users.id')),sa.Column('title',sa.String(200),nullable=False),sa.Column('body',sa.Text(),nullable=False),
        sa.Column('created_at',sa.DateTime(timezone=True),nullable=False,server_default=sa.func.now()))
    op.create_table('question_peer_reviews',sa.Column('id',UUID(),primary_key=True),sa.Column('draft_id',UUID(),sa.ForeignKey('quiz_drafts.id'),nullable=False),
        sa.Column('classroom_id',UUID(),sa.ForeignKey('classrooms.id'),nullable=False),sa.Column('owner_id',UUID(),sa.ForeignKey('users.id'),nullable=False),
        sa.Column('snapshot',JSONB(),nullable=False),sa.Column('fingerprint',sa.String(64),nullable=False),sa.Column('status',sa.String(24),nullable=False,server_default='PENDING'),
        sa.Column('review_note',sa.Text()),sa.Column('reviewer_id',UUID(),sa.ForeignKey('users.id')),sa.Column('reviewed_at',sa.DateTime(timezone=True)),
        sa.Column('created_at',sa.DateTime(timezone=True),nullable=False,server_default=sa.func.now()),sa.UniqueConstraint('draft_id','classroom_id','fingerprint'),
        sa.CheckConstraint("status IN ('PENDING','APPROVED','NEEDS_REVISION','REJECTED')",name='ck_peer_review_status'))
    op.add_column('question_provenance',sa.Column('shared_review_id',UUID(),sa.ForeignKey('question_peer_reviews.id'),nullable=True))

def downgrade():
    raise RuntimeError('Restore a reviewed backup; family consent and review history must not be deleted.')
