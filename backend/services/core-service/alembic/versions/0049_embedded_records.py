"""Keep one-to-one records with their parent; retain the application projections."""
from alembic import op

revision = '0049_embedded_records'
down_revision = '0048_curriculum_collections'
branch_labels = depends_on = None


def embed(parent, child, key, fields, required):
    # Optional child presence is distinct from an empty payload.
    for name,typ in fields.items():
        op.execute(f"ALTER TABLE {parent} ADD COLUMN detail_{name} {typ}")
    marker = required[0]
    missing = ' AND '.join(f'detail_{c} IS NULL' for c in fields)
    complete = ' AND '.join(f'detail_{c} IS NOT NULL' for c in required)
    op.execute(f"ALTER TABLE {parent} ADD CHECK (({missing}) OR ({complete}))")
    copy = ','.join(f'detail_{c}=s.{c}' for c in fields)
    op.execute(f'UPDATE {parent} p SET {copy} FROM {child} s WHERE p.id=s.{key}')
    op.execute(f'DROP TABLE {child} RESTRICT')
    projection = ','.join(f'detail_{c} AS {c}' for c in fields)
    op.execute(f"""CREATE VIEW {child} WITH(security_invoker=true) AS SELECT id AS {key},{projection}
        FROM {parent} WHERE detail_{marker} IS NOT NULL""")
    assign = ','.join(f'detail_{c}=NEW.{c}' for c in fields)
    clear = ','.join(f'detail_{c}=NULL' for c in fields)
    op.execute(f"""CREATE FUNCTION write_{child}() RETURNS trigger LANGUAGE plpgsql
        SET search_path=pg_catalog,public AS $$
        BEGIN
          IF TG_OP='DELETE' THEN
            UPDATE public.{parent} SET {clear} WHERE id=OLD.{key};
            RETURN OLD;
          END IF;
          IF TG_OP='UPDATE' AND NEW.{key}<>OLD.{key} THEN RAISE EXCEPTION 'Immutable parent key'; END IF;
          IF NEW.{marker} IS NULL THEN RAISE not_null_violation; END IF;
          UPDATE public.{parent} SET {assign}
          WHERE id=NEW.{key} AND (TG_OP='UPDATE' OR detail_{marker} IS NULL);
          IF NOT FOUND THEN
            IF EXISTS(SELECT FROM public.{parent} WHERE id=NEW.{key}) THEN RAISE unique_violation;
            ELSE RAISE foreign_key_violation; END IF;
          END IF;
          RETURN NEW;
        END $$""")
    op.execute(f"""CREATE TRIGGER write_row INSTEAD OF INSERT OR UPDATE OR DELETE ON {child}
        FOR EACH ROW EXECUTE FUNCTION write_{child}()""")


def upgrade():
    op.execute("SET LOCAL lock_timeout='10s'")
    op.execute("""LOCK TABLE teaching_documents,library_metadata,learning_assignments,assignment_quizzes,
        questions,question_provenance IN ACCESS EXCLUSIVE MODE""")
    embed('teaching_documents','library_metadata','document_id',
          dict(version='integer',metadata='jsonb',activities='jsonb'),['version','metadata','activities'])
    for col,value in [('version','1'),('metadata',"'{}'::jsonb"),('activities',"'[]'::jsonb")]:
        op.execute(f'ALTER VIEW library_metadata ALTER COLUMN {col} SET DEFAULT {value}')
    embed('learning_assignments','assignment_quizzes','assignment_id',
          dict(questions='jsonb',duration_minutes='integer CHECK(detail_duration_minutes BETWEEN 1 AND 180)'),['questions'])
    embed('questions','question_provenance','question_id',dict(
        owner_id='uuid REFERENCES users',document_id='uuid REFERENCES teaching_documents',
        grade='integer CHECK(detail_grade BETWEEN 6 AND 12)',textbook='varchar(120)',cognitive_level='varchar(30)',
        source_quote='text',chunk_id='varchar(40)',shared_review_id='uuid REFERENCES question_peer_reviews'
    ),['owner_id','grade','textbook','cognitive_level','source_quote'])
    for role in ('anon','authenticated','PUBLIC'):
        check = 'true' if role=='PUBLIC' else f"EXISTS(SELECT FROM pg_roles WHERE rolname='{role}')"
        op.execute(f"""DO $$ BEGIN IF {check} THEN REVOKE ALL ON library_metadata,assignment_quizzes,
            question_provenance FROM {role}; END IF; END $$""")


def downgrade():
    raise RuntimeError('Restore the verified pre-consolidation database backup.')

