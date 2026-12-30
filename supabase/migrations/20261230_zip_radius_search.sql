CREATE OR REPLACE FUNCTION public.cudasave_search(p_q text, p_lat double precision, p_lng double precision, p_radius double precision)
RETURNS TABLE(slug text,name text,address text,city text,state text,online_join boolean,promo_text text,distance_miles numeric,available_routes text[])
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = ''
AS $$
  WITH input AS (
    SELECT CASE WHEN p_q IS NULL THEN extensions.ST_SetSRID(extensions.ST_MakePoint(p_lng,p_lat),4326)::extensions.geography
      WHEN p_q ~ '^[0-9]{5}$' THEN (SELECT z.location FROM cudasave_internal.zip_centroids z WHERE z.zip=p_q)
      ELSE NULL END AS center,
      least(100,greatest(1,coalesce(p_radius,25)))*1609.34 AS meters
  )
  SELECT c.slug::text,c.name::text,c.address,c.city::text,c.state::text,c.online_join,c.promo_text::text,
    CASE WHEN i.center IS NOT NULL AND c.location IS NOT NULL THEN round((extensions.ST_Distance(c.location,i.center)/1609.34)::numeric,1) ELSE NULL END AS distance_miles,
    ARRAY(SELECT r.route_type::text FROM public.credit_union_routes r WHERE r.cu_id=c.id AND r.is_active ORDER BY r.route_type)
  FROM public.credit_unions c CROSS JOIN input i
  WHERE c.is_active AND CASE
    WHEN p_q IS NULL THEN extensions.ST_DWithin(c.location,i.center,i.meters)
    WHEN p_q ~ '^[0-9]{5}$' THEN lower(c.zip_code)=p_q OR (i.center IS NOT NULL AND extensions.ST_DWithin(c.location,i.center,i.meters))
    ELSE lower(c.zip_code)=p_q OR lower(c.city)=p_q OR lower(c.state)=p_q
      OR lower(concat_ws(' ',c.city,c.state))=p_q
      OR lower(concat_ws(' ',c.city,c.state,c.zip_code))=p_q OR strpos(lower(c.name),p_q)>0
  END
  ORDER BY distance_miles ASC NULLS LAST,c.name,c.slug LIMIT (CASE WHEN p_q IS NULL THEN 30 ELSE 50 END);
$$;
REVOKE EXECUTE ON FUNCTION public.cudasave_search(text,double precision,double precision,double precision) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.cudasave_search(text,double precision,double precision,double precision) TO service_role;
