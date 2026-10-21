"""Module 2: align content and graph persistence with the API contract."""
from alembic import op
from sqlalchemy import Column, String, text

revision = "0002_content_graph_contract"
down_revision = "0001_week3"
branch_labels = None
depends_on = None

TOPIC_IDS = [
    ("TOPIC_FR_01", "TOPIC_CM_THANG_TAM_1945", "topic-cm-thang-tam-1945"),
    ("TOPIC_FR_02", "TOPIC_TOAN_QUOC_KHANG_CHIEN_1946", "topic-toan-quoc-khang-chien-1946"),
    ("TOPIC_FR_03", "TOPIC_VIET_BAC_1947", "topic-viet-bac-1947"),
    ("TOPIC_FR_04", "TOPIC_BIEN_GIOI_1950", "topic-bien-gioi-1950"),
    ("TOPIC_FR_05", "TOPIC_KE_HOACH_NAVA_1953", "topic-ke-hoach-nava-1953"),
    ("TOPIC_FR_06", "TOPIC_DONG_XUAN_1953_1954", "topic-dong-xuan-1953-1954"),
    ("TOPIC_FR_07", "TOPIC_DIEN_BIEN_PHU_1954", "topic-dien-bien-phu-1954"),
    ("TOPIC_FR_08", "TOPIC_GIONEVO_1954", "topic-gionevo-1954"),
    ("TOPIC_US_01", "TOPIC_DONG_KHOI_1959_1960", "topic-dong-khoi-1959-1960"),
    ("TOPIC_US_02", "TOPIC_CHIEN_TRANH_DAC_BIET_1961_1965", "topic-chien-tranh-dac-biet-1961-1965"),
    ("TOPIC_US_03", "TOPIC_AP_BAC_1963", "topic-ap-bac-1963"),
    ("TOPIC_US_04", "TOPIC_CHIEN_TRANH_CUC_BO_1965_1968", "topic-chien-tranh-cuc-bo-1965-1968"),
    ("TOPIC_US_05", "TOPIC_MAU_THAN_1968", "topic-mau-than-1968"),
    ("TOPIC_US_06", "TOPIC_VIET_NAM_HOA_1969_1973", "topic-viet-nam-hoa-1969-1973"),
    ("TOPIC_US_07", "TOPIC_PARI_1973", "topic-pari-1973"),
    ("TOPIC_US_08", "TOPIC_MUA_XUAN_1975", "topic-mua-xuan-1975"),
]


def upgrade():
    op.add_column("historical_periods", Column("slug", String(150)))
    op.add_column("historical_periods", Column("public_id", String(180)))
    op.add_column("historical_topics", Column("public_id", String(180)))
    # These fields exist in the canonical init script, but add them for databases
    # created from the earlier ORM-only schema as well.
    op.execute("ALTER TABLE historical_topics ADD COLUMN IF NOT EXISTS content_markdown TEXT")
    op.execute("ALTER TABLE historical_topics ADD COLUMN IF NOT EXISTS event_date VARCHAR(50)")
    op.execute("ALTER TABLE historical_topics ADD COLUMN IF NOT EXISTS location VARCHAR(150)")
    op.execute("ALTER TABLE historical_topics ADD COLUMN IF NOT EXISTS coordinate_x DOUBLE PRECISION DEFAULT 0")
    op.execute("ALTER TABLE historical_topics ADD COLUMN IF NOT EXISTS coordinate_y DOUBLE PRECISION DEFAULT 0")
    op.add_column("topic_relations", Column("public_id", String(180)))
    op.execute("ALTER TABLE topic_relations ADD COLUMN IF NOT EXISTS min_mastery_required FLOAT NOT NULL DEFAULT 0.60")
    op.execute("ALTER TABLE topic_relations ADD COLUMN IF NOT EXISTS description TEXT")

    op.execute("""
        UPDATE historical_periods SET
          slug = CASE WHEN start_year = 1945 THEN 'khang-chien-chong-phap-1945-1954'
                      WHEN start_year = 1954 THEN 'khang-chien-chong-my-1954-1975'
                      ELSE lower(regexp_replace(name, '[^a-zA-Z0-9]+', '-', 'g')) END,
          public_id = CASE WHEN start_year = 1945 THEN 'period-khang-chien-chong-phap-1945-1954'
                           WHEN start_year = 1954 THEN 'period-khang-chien-chong-my-1954-1975'
                           ELSE 'period-' || id::text END,
          order_index = CASE WHEN start_year = 1945 THEN 0 WHEN start_year = 1954 THEN 1 ELSE order_index END
        WHERE slug IS NULL OR public_id IS NULL
    """)
    for old_code, new_code, public_id in TOPIC_IDS:
        op.execute(text("""
            UPDATE historical_topics SET code=:new_code, public_id=:public_id,
                   coordinate_x=CASE WHEN COALESCE(coordinate_x,0)=0 THEN COALESCE(pos_x,0) ELSE coordinate_x END,
                   coordinate_y=CASE WHEN COALESCE(coordinate_y,0)=0 THEN COALESCE(pos_y,0) ELSE coordinate_y END,
                   event_date=COALESCE(event_date, historical_date)
             WHERE code=:old_code AND public_id IS NULL
        """).bindparams(old_code=old_code, new_code=new_code, public_id=public_id))
    op.execute("""
        UPDATE historical_topics SET
          public_id = 'topic-' || lower(replace(regexp_replace(code, '^TOPIC_', ''), '_', '-')),
          coordinate_x = CASE WHEN COALESCE(coordinate_x,0)=0 THEN COALESCE(pos_x,0) ELSE coordinate_x END,
          coordinate_y = CASE WHEN COALESCE(coordinate_y,0)=0 THEN COALESCE(pos_y,0) ELSE coordinate_y END,
          event_date = COALESCE(event_date, historical_date)
        WHERE public_id IS NULL
    """)
    op.execute("UPDATE topic_relations SET public_id='relation-' || replace(id::text, '-', '') WHERE public_id IS NULL")
    op.execute("UPDATE topic_relations SET relation_type='CAUSAL' WHERE relation_type IN ('CAUSES','LEADS_TO')")

    op.alter_column("historical_periods", "slug", nullable=False)
    op.alter_column("historical_periods", "public_id", nullable=False)
    op.alter_column("historical_topics", "public_id", nullable=False)
    op.alter_column("topic_relations", "public_id", nullable=False)
    op.create_unique_constraint("uq_historical_periods_slug", "historical_periods", ["slug"])
    op.create_unique_constraint("uq_historical_periods_public_id", "historical_periods", ["public_id"])
    op.create_unique_constraint("uq_historical_topics_public_id", "historical_topics", ["public_id"])
    op.create_unique_constraint("uq_topic_relations_public_id", "topic_relations", ["public_id"])

    # Prevent the ORM/database from cascading content deletion through periods or edges.
    op.drop_constraint("historical_topics_period_id_fkey", "historical_topics", type_="foreignkey")
    op.create_foreign_key("fk_topics_period_restrict", "historical_topics", "historical_periods", ["period_id"], ["id"], ondelete="RESTRICT")
    op.drop_constraint("topic_relations_source_topic_id_fkey", "topic_relations", type_="foreignkey")
    op.create_foreign_key("fk_relations_source_restrict", "topic_relations", "historical_topics", ["source_topic_id"], ["id"], ondelete="RESTRICT")
    op.drop_constraint("topic_relations_target_topic_id_fkey", "topic_relations", type_="foreignkey")
    op.create_foreign_key("fk_relations_target_restrict", "topic_relations", "historical_topics", ["target_topic_id"], ["id"], ondelete="RESTRICT")
    for table, column in [
        ("questions", "topic_id"),
        ("cat_sessions", "target_topic_id"),
        ("student_topic_mastery", "topic_id"),
        ("remedial_packages", "topic_id"),
    ]:
        fk_name = f"{table}_{column}_fkey"
        op.drop_constraint(fk_name, table, type_="foreignkey")
        op.create_foreign_key(f"fk_{table}_{column}_restrict", table, "historical_topics", [column], ["id"], ondelete="RESTRICT")

    op.create_check_constraint(
        "chk_topic_relation_type_module2", "topic_relations",
        "relation_type IN ('PREREQUISITE', 'CAUSAL', 'CHRONOLOGICAL')",
    )
    op.create_check_constraint(
        "chk_topic_relation_mastery_module2", "topic_relations",
        "min_mastery_required >= 0 AND min_mastery_required <= 1",
    )


def downgrade():
    raise RuntimeError("Module 2 migration is intentionally forward-only to preserve content and IDs.")
