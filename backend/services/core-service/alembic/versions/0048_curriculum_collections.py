"""Store curriculum levels and student collections in typed tables."""
from alembic import op

revision = '0048_curriculum_collections'
down_revision = '0047_consolidate_account_storage'
branch_labels = depends_on = None


def upgrade():
    op.execute("SET LOCAL lock_timeout='10s'")
    op.execute("""
        LOCK TABLE topics, chapters, lessons, student_notebook_groups, study_flashcard_decks,
                   student_notebook_notes, study_flashcards IN ACCESS EXCLUSIVE MODE
    """)
    op.execute("""
        CREATE TABLE curriculum_nodes (
            id uuid PRIMARY KEY DEFAULT gen_random_uuid(), kind text NOT NULL,
            parent_id uuid, parent_kind text GENERATED ALWAYS AS
                (CASE kind WHEN 'chapter' THEN 'topic' WHEN 'lesson' THEN 'chapter' END) STORED,
            code varchar(50) NOT NULL, title varchar(200) NOT NULL, summary text, description text,
            content_markdown text, event_date varchar(50), location varchar(150),
            coordinate_x float8 NOT NULL DEFAULT 0, coordinate_y float8 NOT NULL DEFAULT 0,
            order_index integer NOT NULL DEFAULT 0, created_by uuid REFERENCES users ON DELETE SET NULL,
            created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
            UNIQUE (id,kind), FOREIGN KEY (parent_id,parent_kind) REFERENCES curriculum_nodes(id,kind) ON DELETE RESTRICT,
            CHECK(kind IN ('topic','chapter','lesson') AND (kind='topic')=(parent_id IS NULL)),
            CHECK(kind<>'lesson' OR summary IS NOT NULL)
        )
    """)
    op.execute("CREATE UNIQUE INDEX curriculum_root_code ON curriculum_nodes(code) WHERE parent_id IS NULL")
    op.execute("CREATE UNIQUE INDEX curriculum_child_code ON curriculum_nodes(parent_id,code) WHERE parent_id IS NOT NULL")
    base = 'id,code,title,summary,order_index,created_at,updated_at'
    levels = [
        ('topics','topic',base+',description,coordinate_x,coordinate_y',None),
        ('chapters','chapter',base+',description','topic_id'),
        ('lessons','lesson',base+',content_markdown,event_date,location,coordinate_x,coordinate_y,created_by','chapter_id')
    ]
    for table,kind,cols,parent in levels:
        dest = cols + (',parent_id' if parent else '')
        source = cols + (','+parent if parent else '')
        op.execute(f"INSERT INTO curriculum_nodes(kind,{dest}) SELECT '{kind}',{source} FROM {table}")
    op.execute("DROP TABLE lessons,chapters,topics RESTRICT")
    for table,kind,cols,parent in levels:
        fields = cols + (',parent_id AS '+parent if parent else '')
        op.execute(f"""CREATE VIEW {table} WITH(security_invoker=true) AS SELECT {fields},kind
                   FROM curriculum_nodes WHERE kind='{kind}' WITH LOCAL CHECK OPTION""")
        op.execute(f"ALTER VIEW {table} ALTER COLUMN kind SET DEFAULT '{kind}'")

    op.execute("""
        CREATE TABLE study_collections (
            id uuid PRIMARY KEY, student_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,
            title varchar(120) NOT NULL, kind text NOT NULL CHECK(kind IN ('deck','notebook')),
            UNIQUE(id,kind)
        )
    """)
    op.execute("CREATE INDEX study_collections_owner_kind ON study_collections(student_id,kind)")
    for table,kind,child,key,fk in (
        ('study_flashcard_decks','deck','study_flashcards','deck_id','fk_study_flashcards_deck'),
        ('student_notebook_groups','notebook','student_notebook_notes','group_id','fk_notebook_note_group')
    ):
        op.execute(f"INSERT INTO study_collections SELECT id,student_id,title,'{kind}' FROM {table}")
        op.execute(f"ALTER TABLE {child} DROP CONSTRAINT {fk}, ADD COLUMN collection_kind text NOT NULL DEFAULT '{kind}' CHECK(collection_kind='{kind}')")
        op.execute(f"""ALTER TABLE {child} ADD FOREIGN KEY ({key},collection_kind)
                    REFERENCES study_collections(id,kind) ON DELETE SET NULL ({key})""")
        op.execute(f"DROP TABLE {table} RESTRICT")
        op.execute(f"""CREATE VIEW {table} WITH(security_invoker=true) AS SELECT id,student_id,title,kind
                    FROM study_collections WHERE kind='{kind}' WITH LOCAL CHECK OPTION""")
        op.execute(f"ALTER VIEW {table} ALTER COLUMN kind SET DEFAULT '{kind}'")
    # Supabase may grant new public relations to Data API roles through default privileges.
    for role in ('anon','authenticated','PUBLIC'):
        check = 'true' if role=='PUBLIC' else f"EXISTS(SELECT FROM pg_roles WHERE rolname='{role}')"
        op.execute(f"""DO $$ BEGIN IF {check} THEN REVOKE ALL ON curriculum_nodes,topics,chapters,lessons,
            study_collections,study_flashcard_decks,student_notebook_groups FROM {role}; END IF; END $$""")


def downgrade():
    raise RuntimeError('Restore the verified pre-consolidation database backup.')

