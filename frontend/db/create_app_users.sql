CREATE TABLE IF NOT EXISTS app_users (
    clerk_user_id TEXT PRIMARY KEY,

    email TEXT,
    first_name TEXT,
    last_name TEXT,
    username TEXT,
    image_url TEXT,

    public_metadata JSONB NOT NULL DEFAULT '{}'::jsonb,

    clerk_created_at TIMESTAMPTZ,

    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_app_users_email
ON app_users(email);

CREATE INDEX IF NOT EXISTS idx_app_users_created_at
ON app_users(created_at);