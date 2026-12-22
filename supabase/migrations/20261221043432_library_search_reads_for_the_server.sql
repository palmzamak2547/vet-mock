-- library_search answers the server's own key as it answers a member.
--
-- Athene (CUVETSMO's assistant) asks VetMock's AI route for sources, server to
-- server, after it has itself checked that the asker signed in with a Chula
-- account (api/_lib/ai/bridge.js). The route then reads the library with the
-- service role, whose request has no auth.uid(), so chula_access() turned it
-- away while the wall is on. The service role already reads every table past
-- row security; this lets the one search function answer it too, with what a
-- member sees: public and restricted documents, never a held one
-- (20261107140012_library_pii_held_not_served.sql). Anon and authenticated
-- callers are answered exactly as in 20261107141605_library_search_asks_the_wall.sql.
create or replace function public.library_search(q text, max_docs int default 30)
returns table (slug text, page int, hits int, snippet text)
language plpgsql
stable
security definer
set search_path = public, extensions
as $$
declare
  terms text[];
  cond text;
  visible text[] := case when auth.role() in ('authenticated', 'service_role')
    then array['public', 'restricted'] else array['public'] end;
begin
  if not (public.chula_access() or auth.role() = 'service_role') then
    return;
  end if;
  terms := array(
    select t from regexp_split_to_table(lower(trim(coalesce(q, ''))), '\s+') as t
    where t <> '' limit 6
  );
  if coalesce(array_length(terms, 1), 0) = 0 or length(array_to_string(terms, '')) < 3 then
    return;
  end if;
  -- One ILIKE per term, joined with AND: `body ilike all (array)` is never
  -- served by the trigram index (measured 782 ms seq scan vs 30 ms bitmap scan
  -- for the same term). %L quotes each pattern, so the query text is safe.
  select string_agg(format('p.body ilike %L', '%' || replace(replace(replace(t, '\', '\\'), '%', '\%'), '_', '\_') || '%'), ' and ')
    into cond
    from unnest(terms) as t;
  return query execute format($q$
    with m as materialized (
      select d.slug, p.page, p.body
      from public.library_doc_pages p
      join public.library_docs d on d.id = p.doc_id
      where %s and d.status = any ($1) and d.text_status is distinct from 'pii_held'
    ),
    ranked as (
      select m.slug, min(m.page) as first_page, count(*)::int as hits
      from m group by m.slug
      order by count(*) desc, m.slug
      limit $2
    )
    select r.slug, r.first_page, r.hits,
      (select substr(m.body, greatest(1, strpos(lower(m.body), $3) - 60), 200)
       from m where m.slug = r.slug and m.page = r.first_page)
    from ranked r
    order by r.hits desc, r.slug
  $q$, cond) using visible, least(greatest(max_docs, 1), 50), terms[1];
end
$$;

revoke all on function public.library_search(text, int) from public;
grant execute on function public.library_search(text, int) to anon, authenticated, service_role;
