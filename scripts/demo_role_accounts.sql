-- Chi dung cho kiem tra tren may ca nhan. Khong tu dong chay khi khoi tao CSDL.
-- Mat khau chung cua ba tai khoan demo: HistoryDemo2026!
CREATE EXTENSION IF NOT EXISTS pgcrypto;

INSERT INTO users (username, email, full_name, password_hash, role, is_active, status)
VALUES
  ('demo_student', 'demo_student@example.com', 'Hoc sinh Demo', crypt('HistoryDemo2026!', gen_salt('bf')), 'STUDENT', TRUE, 'ACTIVE'),
  ('demo_teacher', 'demo_teacher@example.com', 'Giao vien Demo', crypt('HistoryDemo2026!', gen_salt('bf')), 'TEACHER', TRUE, 'ACTIVE'),
  ('demo_admin', 'demo_admin@example.com', 'Quan tri Demo', crypt('HistoryDemo2026!', gen_salt('bf')), 'ADMIN', TRUE, 'ACTIVE')
ON CONFLICT (username) DO UPDATE
SET email = EXCLUDED.email,
    password_hash = EXCLUDED.password_hash,
    role = EXCLUDED.role,
    is_active = TRUE,
    status = 'ACTIVE';
