CREATE EXTENSION IF NOT EXISTS postgis;

CREATE TABLE credit_unions (
    id              SERIAL PRIMARY KEY,
    slug            VARCHAR(120) UNIQUE NOT NULL,
    name            VARCHAR(200) NOT NULL,
    google_place_id VARCHAR(255) UNIQUE,
    address         TEXT,
    city            VARCHAR(100),
    state           CHAR(2),
    zip_code        VARCHAR(15),
    location        GEOGRAPHY(POINT, 4326),
    destination_url TEXT NOT NULL,
    online_join     BOOLEAN DEFAULT TRUE,
    promo_text      VARCHAR(255),
    is_active       BOOLEAN DEFAULT TRUE,
    updated_at      TIMESTAMP DEFAULT NOW()
);

CREATE INDEX idx_cu_location ON credit_unions USING GIST (location);

CREATE TABLE credit_union_routes (
    id              SERIAL PRIMARY KEY,
    cu_id           INT REFERENCES credit_unions(id) ON DELETE CASCADE,
    route_type      VARCHAR(40) NOT NULL, -- 'home', 'loans', 'refinance', 'auto', 'bonus'
    destination_url TEXT NOT NULL,
    cta_label       VARCHAR(100),
    is_active       BOOLEAN DEFAULT TRUE,
    UNIQUE (cu_id, route_type)
);

CREATE TABLE click_logs (
    id          BIGSERIAL PRIMARY KEY,
    cu_id       INT REFERENCES credit_unions(id),
    route_type  VARCHAR(40) DEFAULT 'home',
    clicked_at  TIMESTAMP DEFAULT NOW(),
    user_ip     INET,
    user_agent  TEXT,
    referrer    TEXT
);
