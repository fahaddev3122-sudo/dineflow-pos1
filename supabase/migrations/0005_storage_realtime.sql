-- Supabase-specific: product image bucket and realtime for the kitchen display.
do $$ begin
  if to_regclass('storage.buckets') is not null then
    insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
    values ('product-images','product-images',true,2097152,array['image/png','image/jpeg','image/webp']) on conflict (id) do nothing;
    execute $p$ create policy "tenant image insert" on storage.objects for insert to authenticated
      with check (bucket_id='product-images' and public.has_perm(((storage.foldername(name))[1])::uuid,'menu.manage')) $p$;
    execute $p$ create policy "tenant image delete" on storage.objects for delete to authenticated
      using (bucket_id='product-images' and public.has_perm(((storage.foldername(name))[1])::uuid,'menu.manage')) $p$;
  end if;
  if exists(select 1 from pg_publication where pubname='supabase_realtime') then
    alter publication supabase_realtime add table public.kitchen_orders;
  end if;
end $$;
