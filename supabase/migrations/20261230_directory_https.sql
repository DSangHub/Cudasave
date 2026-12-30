-- Public directory is served by a narrowly scoped Edge Function. No anonymous table access.
CREATE OR REPLACE FUNCTION public.cudasave_search(p_q text, p_lat double precision, p_lng double precision, p_radius double precision)
RETURNS TABLE(slug text,name text,address text,city text,state text,online_join boolean,promo_text text,distance_miles numeric,available_routes text[])
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = ''
AS $$
  SELECT c.slug::text,c.name::text,c.address,c.city::text,c.state::text,c.online_join,c.promo_text::text,
    CASE WHEN p_q IS NULL THEN round((extensions.ST_Distance(c.location,extensions.ST_SetSRID(extensions.ST_MakePoint(p_lng,p_lat),4326)::extensions.geography)/1609.34)::numeric,1) ELSE NULL END AS distance_miles,
    ARRAY(SELECT r.route_type::text FROM public.credit_union_routes r WHERE r.cu_id=c.id AND r.is_active ORDER BY r.route_type)
  FROM public.credit_unions c
  WHERE c.is_active AND CASE WHEN p_q IS NOT NULL THEN
    lower(c.zip_code)=p_q OR lower(c.city)=p_q OR lower(c.state)=p_q
    OR lower(concat_ws(' ',c.city,c.state))=p_q
    OR lower(concat_ws(' ',c.city,c.state,c.zip_code))=p_q OR strpos(lower(c.name),p_q)>0
  ELSE extensions.ST_DWithin(c.location,extensions.ST_SetSRID(extensions.ST_MakePoint(p_lng,p_lat),4326)::extensions.geography,p_radius*1609.34) END
  ORDER BY distance_miles ASC,c.name,c.slug LIMIT (CASE WHEN p_q IS NULL THEN 30 ELSE 50 END);
$$;
CREATE OR REPLACE FUNCTION public.cudasave_resolve(p_slug text,p_route text)
RETURNS TABLE(id integer,target_url text,resolved_route text)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = ''
AS $$
 SELECT c.id,coalesce(r.destination_url,c.destination_url),coalesce(r.route_type,'home')::text
 FROM public.credit_unions c LEFT JOIN public.credit_union_routes r
 ON c.id=r.cu_id AND r.route_type=p_route AND r.is_active
 WHERE c.slug=p_slug AND c.is_active;
$$;
REVOKE EXECUTE ON FUNCTION public.cudasave_search(text,double precision,double precision,double precision),public.cudasave_resolve(text,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.cudasave_search(text,double precision,double precision,double precision),public.cudasave_resolve(text,text) TO service_role;
GRANT SELECT ON public.credit_unions,public.credit_union_routes TO service_role;
GRANT INSERT ON public.click_logs TO service_role;
GRANT USAGE ON SEQUENCE public.click_logs_id_seq TO service_role;
