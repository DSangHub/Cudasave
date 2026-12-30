ALTER TABLE public.credit_unions
 ADD COLUMN IF NOT EXISTS ncua_charter integer,
 ADD COLUMN IF NOT EXISTS ncua_site_id integer,
 ADD COLUMN IF NOT EXISTS source_as_of date,
 ADD COLUMN IF NOT EXISTS source_location_type text,
 ADD COLUMN IF NOT EXISTS location_precision text;
CREATE INDEX IF NOT EXISTS idx_cu_zip ON public.credit_unions (lower(zip_code)) WHERE is_active;
CREATE INDEX IF NOT EXISTS idx_cu_ncua_charter ON public.credit_unions (ncua_charter) WHERE ncua_charter IS NOT NULL;
