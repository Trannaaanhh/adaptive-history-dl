-- Mã lớp mẫu cho màn hình đăng ký học sinh. Chỉ chạy sau seed tài khoản giáo viên.
ALTER TABLE classrooms ALTER COLUMN class_code TYPE VARCHAR(20);
INSERT INTO classrooms (id, code, class_code, name, grade, school_year, teacher_id)
VALUES ('44444444-4444-4444-4444-444444444444', 'ND-12A1-2026', 'ND-12A1-2026', '12A1', 12, '2026-2027', '22222222-2222-2222-2222-222222222222')
ON CONFLICT (code) DO NOTHING;
