revoke all on table public.social_content_posts from public, anon;
grant select, insert, update, delete on table public.social_content_posts to authenticated;
revoke all on function public.socialos_approve_content_post(uuid) from public, anon;
grant execute on function public.socialos_approve_content_post(uuid) to authenticated;
revoke all on function public.socialos_schedule_content_post(uuid,timestamptz) from public, anon;
grant execute on function public.socialos_schedule_content_post(uuid,timestamptz) to authenticated;
