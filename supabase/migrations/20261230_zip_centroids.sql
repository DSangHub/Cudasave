CREATE SCHEMA IF NOT EXISTS cudasave_internal;
REVOKE ALL ON SCHEMA cudasave_internal FROM PUBLIC,anon,authenticated;
GRANT USAGE ON SCHEMA cudasave_internal TO service_role;
CREATE TABLE IF NOT EXISTS cudasave_internal.zip_centroids (
 zip text PRIMARY KEY CHECK (zip ~ '^[0-9]{5}$'),
 location extensions.geography(Point,4326) NOT NULL
);
ALTER TABLE cudasave_internal.zip_centroids ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON cudasave_internal.zip_centroids FROM PUBLIC,anon,authenticated;
GRANT SELECT ON cudasave_internal.zip_centroids TO service_role;
