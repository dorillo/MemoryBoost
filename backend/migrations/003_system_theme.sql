-- Выбор темы у существующих пользователей сохраняется.
ALTER TABLE users ALTER COLUMN settings SET DEFAULT '{"theme":"system","reminders":false}'::jsonb;
