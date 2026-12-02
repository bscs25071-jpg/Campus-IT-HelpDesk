CREATE TABLE IF NOT EXISTS users (
  id serial PRIMARY KEY,
  name varchar(80) NOT NULL,
  email varchar(254) UNIQUE NOT NULL,
  password_hash text NOT NULL,
  role text NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS tickets (
  id serial PRIMARY KEY,
  user_id integer NOT NULL REFERENCES users(id),
  title varchar(120) NOT NULL,
  category text NOT NULL CHECK (category IN ('Wi-Fi', 'Account Access', 'Lab Computer', 'Other')),
  description_encrypted text NOT NULL,
  status text NOT NULL DEFAULT 'Open' CHECK (status IN ('Open', 'In Progress', 'Resolved')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS tickets_owner ON tickets(user_id, created_at DESC);
