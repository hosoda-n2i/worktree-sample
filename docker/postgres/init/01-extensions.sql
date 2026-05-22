-- Postgres 起動時に一度だけ実行される初期化スクリプト。
-- 追加スキーマ/拡張が必要になればここに追記する。
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "pgcrypto";
