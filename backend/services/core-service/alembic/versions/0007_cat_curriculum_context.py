from alembic import op
import sqlalchemy as sa
revision='0007_cat_curriculum_context'
down_revision='0006_learning_workflows'
branch_labels=None
depends_on=None
def upgrade():
    columns={c['name']:c for c in sa.inspect(op.get_bind()).get_columns('cat_sessions')}
    for name,type_ in [('grade',sa.Integer()),('textbook',sa.String(30))]:
        if name not in columns:op.add_column('cat_sessions',sa.Column(name,type_,nullable=True))
        elif not columns[name]['nullable'] or (name=='grade' and not isinstance(columns[name]['type'],sa.Integer)) or (name=='textbook' and getattr(columns[name]['type'],'length',None)!=30):
            raise RuntimeError('Existing CAT context column is incompatible: '+name)
def downgrade():
    raise RuntimeError('Use a reviewed backup to restore previous schema.')
