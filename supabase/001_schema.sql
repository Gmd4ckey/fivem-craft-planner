-- Dedicated objects for the independent, public FiveM Craft site.
CREATE TABLE public.fivem_craft_catalog (
  id integer PRIMARY KEY CHECK (id=1),
  revision bigint NOT NULL DEFAULT 0 CHECK (revision>=0),
  catalog jsonb NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE public.fivem_craft_catalog ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.fivem_craft_catalog FROM anon, authenticated;

CREATE FUNCTION public.fivem_craft_validate(p_catalog jsonb)
RETURNS void LANGUAGE plpgsql SET search_path=pg_catalog AS $$
DECLARE r jsonb; i jsonb; names jsonb; g text; f text; v numeric;
BEGIN
 IF jsonb_typeof(p_catalog) IS DISTINCT FROM 'object' OR octet_length(p_catalog::text)>2000000 THEN RAISE EXCEPTION 'invalid_catalog'; END IF;
 IF jsonb_typeof(p_catalog->'recipes') IS DISTINCT FROM 'array' OR jsonb_array_length(p_catalog->'recipes')>1000 THEN RAISE EXCEPTION 'invalid_recipes'; END IF;
 IF jsonb_typeof(p_catalog->'materials') IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'invalid_materials'; END IF;
 FOREACH g IN ARRAY ARRAY['craft','drug'] LOOP
  names:=p_catalog->'materials'->g;
  IF jsonb_typeof(names) IS DISTINCT FROM 'array' OR jsonb_array_length(names)>2000 THEN RAISE EXCEPTION 'invalid_materials'; END IF;
  FOR i IN SELECT value FROM jsonb_array_elements(names) LOOP
   IF jsonb_typeof(i) IS DISTINCT FROM 'string' OR length(btrim(i#>>'{}')) NOT BETWEEN 1 AND 100 THEN RAISE EXCEPTION 'invalid_material_name'; END IF;
  END LOOP;
 END LOOP;
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(p_catalog->'recipes') a GROUP BY a->>'id' HAVING count(*)>1) THEN RAISE EXCEPTION 'duplicate_recipe'; END IF;
 FOR r IN SELECT value FROM jsonb_array_elements(p_catalog->'recipes') LOOP
  IF jsonb_typeof(r) IS DISTINCT FROM 'object' THEN RAISE EXCEPTION 'invalid_recipe'; END IF;
  IF EXISTS(SELECT 1 FROM jsonb_object_keys(r) k WHERE k NOT IN ('id','category','name','yield','ingredients','minSkill','labor','price','image','sewingGroup','weaponGroup')) THEN RAISE EXCEPTION 'unknown_recipe_field'; END IF;
  IF jsonb_typeof(r->'id') IS DISTINCT FROM 'string' OR length(r->>'id') NOT BETWEEN 1 AND 150 THEN RAISE EXCEPTION 'invalid_id'; END IF;
  IF (r->>'category') IS NULL OR r->>'category' NOT IN ('weapon','sewing','chemical','gang_weapon','gang_sewing','drug') THEN RAISE EXCEPTION 'invalid_category'; END IF;
  IF r ? 'sewingGroup' AND (r->>'category' NOT IN ('sewing','gang_sewing') OR jsonb_typeof(r->'sewingGroup') IS DISTINCT FROM 'string' OR r->>'sewingGroup' NOT IN ('crime','attachment','armor')) THEN RAISE EXCEPTION 'invalid_sewing_group'; END IF;
  IF r ? 'weaponGroup' AND (r->>'category' NOT IN ('weapon','gang_weapon') OR jsonb_typeof(r->'weaponGroup') IS DISTINCT FROM 'string' OR r->>'weaponGroup' NOT IN ('melee','pistol','smg','assault')) THEN RAISE EXCEPTION 'invalid_weapon_group'; END IF;
  IF jsonb_typeof(r->'name') IS DISTINCT FROM 'string' OR length(btrim(r->>'name')) NOT BETWEEN 1 AND 100 THEN RAISE EXCEPTION 'invalid_name'; END IF;
  IF jsonb_typeof(r->'yield') IS DISTINCT FROM 'number' THEN RAISE EXCEPTION 'invalid_yield'; END IF;
  v:=(r->>'yield')::numeric; IF v NOT BETWEEN 1 AND 1000000 OR trunc(v)<>v THEN RAISE EXCEPTION 'invalid_yield'; END IF;
  FOREACH f IN ARRAY ARRAY['minSkill','labor','price'] LOOP
   IF r ? f AND jsonb_typeof(r->f)<>'null' THEN
    IF jsonb_typeof(r->f) IS DISTINCT FROM 'number' THEN RAISE EXCEPTION 'invalid_details'; END IF;
    v:=(r->>f)::numeric; IF v NOT BETWEEN 0 AND 1000000000 OR (f<>'price' AND trunc(v)<>v) OR (f='price' AND trunc(v,2)<>v) THEN RAISE EXCEPTION 'invalid_details'; END IF;
   END IF;
  END LOOP;
  IF r ? 'image' AND jsonb_typeof(r->'image')<>'null' AND (jsonb_typeof(r->'image') IS DISTINCT FROM 'string' OR r->>'image' !~ '^storage:[a-f0-9]{64}\.(png|jpg|webp)$') THEN RAISE EXCEPTION 'invalid_image'; END IF;
  IF jsonb_typeof(r->'ingredients') IS DISTINCT FROM 'array' OR jsonb_array_length(r->'ingredients') NOT BETWEEN 1 AND 200 THEN RAISE EXCEPTION 'invalid_ingredients'; END IF;
  IF EXISTS(SELECT 1 FROM jsonb_array_elements(r->'ingredients') a GROUP BY btrim(a->>'name') HAVING count(*)>1) THEN RAISE EXCEPTION 'duplicate_material'; END IF;
  FOR i IN SELECT value FROM jsonb_array_elements(r->'ingredients') LOOP
   IF jsonb_typeof(i->'name') IS DISTINCT FROM 'string' OR length(btrim(i->>'name')) NOT BETWEEN 1 AND 100 OR jsonb_typeof(i->'qty') IS DISTINCT FROM 'number' THEN RAISE EXCEPTION 'invalid_ingredient'; END IF;
   v:=(i->>'qty')::numeric;IF v NOT BETWEEN 1 AND 1000000 OR trunc(v)<>v THEN RAISE EXCEPTION 'invalid_quantity'; END IF;
  END LOOP;
 END LOOP;
END; $$;
REVOKE ALL ON FUNCTION public.fivem_craft_validate(jsonb) FROM PUBLIC,anon,authenticated;

CREATE FUNCTION public.fivem_craft_get_catalog()
RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog AS $$
 SELECT jsonb_build_object('revision',revision,'catalog',catalog) FROM public.fivem_craft_catalog WHERE id=1;
$$;
REVOKE ALL ON FUNCTION public.fivem_craft_get_catalog() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.fivem_craft_get_catalog() TO anon,authenticated;

CREATE FUNCTION public.fivem_craft_save_catalog(p_revision bigint,p_catalog jsonb)
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog AS $$
DECLARE next_revision bigint;
BEGIN
 IF p_revision IS NULL OR p_revision<0 THEN RAISE EXCEPTION 'invalid_revision'; END IF;
 PERFORM public.fivem_craft_validate(p_catalog);
 UPDATE public.fivem_craft_catalog SET catalog=jsonb_build_object('recipes',p_catalog->'recipes','materials',p_catalog->'materials'),revision=revision+1,updated_at=now() WHERE id=1 AND revision=p_revision RETURNING revision INTO next_revision;
 IF NOT FOUND THEN RAISE EXCEPTION 'edit_conflict'; END IF;
 RETURN jsonb_build_object('revision',next_revision);
END; $$;
REVOKE ALL ON FUNCTION public.fivem_craft_save_catalog(bigint,jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.fivem_craft_save_catalog(bigint,jsonb) TO anon,authenticated;
