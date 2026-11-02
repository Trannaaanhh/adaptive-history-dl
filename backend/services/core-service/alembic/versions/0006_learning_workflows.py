"""Frozen workflow schema; later ORM fields must not leak into revision 0006."""
from alembic import op
revision = '0006_learning_workflows'
down_revision = '0005_interaction_encoding'
branch_labels = None
depends_on = None


def upgrade():
    op.execute("""
CREATE TABLE teaching_documents (
	id UUID NOT NULL,
	owner_id UUID NOT NULL,
	topic_id UUID NOT NULL,
	title VARCHAR(200) NOT NULL,
	grade INTEGER NOT NULL,
	textbook VARCHAR(30) NOT NULL,
	filename VARCHAR(255) NOT NULL,
	sha256 VARCHAR(64) NOT NULL,
	file_bytes BYTEA NOT NULL,
	text TEXT NOT NULL,
	chunks JSONB NOT NULL,
	status VARCHAR(20) NOT NULL,
	review_note TEXT,
	created_at TIMESTAMP WITH TIME ZONE NOT NULL,
	PRIMARY KEY (id),
	FOREIGN KEY(owner_id) REFERENCES users (id),
	FOREIGN KEY(topic_id) REFERENCES historical_topics (id)
);
CREATE INDEX ix_teaching_documents_owner_id ON teaching_documents (owner_id);
CREATE TABLE quiz_drafts (
	id UUID NOT NULL,
	owner_id UUID NOT NULL,
	document_ids JSONB NOT NULL,
	questions JSONB NOT NULL,
	configuration JSONB NOT NULL,
	model_version VARCHAR(200),
	saved_question_ids JSONB NOT NULL,
	created_at TIMESTAMP WITH TIME ZONE NOT NULL,
	PRIMARY KEY (id),
	FOREIGN KEY(owner_id) REFERENCES users (id)
);
CREATE INDEX ix_quiz_drafts_owner_id ON quiz_drafts (owner_id);
CREATE TABLE question_provenance (
	question_id UUID NOT NULL,
	document_id UUID,
	owner_id UUID NOT NULL,
	grade INTEGER NOT NULL,
	textbook VARCHAR(30) NOT NULL,
	cognitive_level VARCHAR(30) NOT NULL,
	source_quote TEXT NOT NULL,
	chunk_id VARCHAR(40),
	PRIMARY KEY (question_id),
	FOREIGN KEY(question_id) REFERENCES questions (id) ON DELETE CASCADE,
	FOREIGN KEY(document_id) REFERENCES teaching_documents (id),
	FOREIGN KEY(owner_id) REFERENCES users (id)
);
CREATE TABLE reading_highlights (
	id UUID NOT NULL,
	student_id UUID NOT NULL,
	document_id UUID NOT NULL,
	note_id UUID NOT NULL,
	start_offset INTEGER NOT NULL,
	end_offset INTEGER NOT NULL,
	quote TEXT NOT NULL,
	color VARCHAR(10) NOT NULL,
	created_at TIMESTAMP WITH TIME ZONE NOT NULL,
	PRIMARY KEY (id),
	FOREIGN KEY(student_id) REFERENCES users (id),
	FOREIGN KEY(document_id) REFERENCES teaching_documents (id),
	FOREIGN KEY(note_id) REFERENCES student_notebook_notes (id) ON DELETE CASCADE
);
CREATE INDEX ix_reading_highlights_student_id ON reading_highlights (student_id);
CREATE TABLE study_flashcards (
	id UUID NOT NULL,
	student_id UUID NOT NULL,
	note_id UUID NOT NULL,
	front TEXT NOT NULL,
	back TEXT NOT NULL,
	step INTEGER NOT NULL,
	due_at TIMESTAMP WITH TIME ZONE NOT NULL,
	PRIMARY KEY (id),
	UNIQUE (student_id, note_id),
	FOREIGN KEY(student_id) REFERENCES users (id),
	FOREIGN KEY(note_id) REFERENCES student_notebook_notes (id) ON DELETE CASCADE
);
CREATE TABLE assignment_quizzes (
	assignment_id UUID NOT NULL,
	questions JSONB NOT NULL,
	PRIMARY KEY (assignment_id),
	FOREIGN KEY(assignment_id) REFERENCES learning_assignments (id) ON DELETE CASCADE
);
CREATE TABLE assignment_answers (
	id UUID NOT NULL,
	assignment_id UUID NOT NULL,
	student_id UUID NOT NULL,
	answers JSONB NOT NULL,
	created_at TIMESTAMP WITH TIME ZONE NOT NULL,
	PRIMARY KEY (id),
	UNIQUE (assignment_id, student_id),
	FOREIGN KEY(assignment_id) REFERENCES learning_assignments (id) ON DELETE CASCADE,
	FOREIGN KEY(student_id) REFERENCES users (id)
);
CREATE TABLE quiz_battles (
	id UUID NOT NULL,
	code VARCHAR(12) NOT NULL,
	owner_id UUID NOT NULL,
	opponent_id UUID,
	mode VARCHAR(10) NOT NULL,
	status VARCHAR(20) NOT NULL,
	configuration JSONB NOT NULL,
	questions JSONB NOT NULL,
	answers JSONB NOT NULL,
	started_at TIMESTAMP WITH TIME ZONE,
	created_at TIMESTAMP WITH TIME ZONE NOT NULL,
	PRIMARY KEY (id),
	UNIQUE (code),
	FOREIGN KEY(owner_id) REFERENCES users (id),
	FOREIGN KEY(opponent_id) REFERENCES users (id)
);
CREATE TABLE battle_ratings (
	student_id UUID NOT NULL,
	points INTEGER NOT NULL,
	wins INTEGER NOT NULL,
	PRIMARY KEY (student_id),
	FOREIGN KEY(student_id) REFERENCES users (id)
);
CREATE TABLE campaign_events (
	id UUID NOT NULL,
	topic_id UUID NOT NULL,
	owner_id UUID NOT NULL,
	title VARCHAR(200) NOT NULL,
	date VARCHAR(10) NOT NULL,
	description TEXT NOT NULL,
	source_url TEXT NOT NULL,
	geometry JSONB NOT NULL,
	status VARCHAR(20) NOT NULL,
	PRIMARY KEY (id),
	FOREIGN KEY(topic_id) REFERENCES historical_topics (id),
	FOREIGN KEY(owner_id) REFERENCES users (id)
);
    """)
    op.create_check_constraint('ck_document_grade', 'teaching_documents', 'grade BETWEEN 6 AND 12')
    op.create_check_constraint('ck_question_grade', 'question_provenance', 'grade BETWEEN 6 AND 12')
    op.create_check_constraint('ck_highlight_offsets', 'reading_highlights', 'start_offset >= 0 AND end_offset > start_offset')


def downgrade():
    raise RuntimeError('Destructive downgrade is disabled; restore a reviewed backup instead.')
