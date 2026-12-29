-- Beautiful Earth AI production foundation: tenant-scoped projects, scenes and queue integration.
create table if not exists public.beautiful_earth_agent_registry (
  agent_key text primary key check (agent_key ~ '^[a-z][a-z0-9_]{1,79}$'),
  team text not null,
  display_name text not null,
  purpose text not null,
  depends_on jsonb not null default '[]'::jsonb check (jsonb_typeof(depends_on)='array'),
  permitted_tools jsonb not null default '[]'::jsonb check (jsonb_typeof(permitted_tools)='array'),
  evaluation_key text not null,
  enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
insert into public.beautiful_earth_agent_registry
(agent_key,team,display_name,purpose,depends_on,permitted_tools,evaluation_key)
values
  ('ceo_orchestrator','executive','CEO Orchestrator','Prioritise approved production goals and coordinate bounded tasks','[]'::jsonb,'["workflow.read","workflow.dispatch"]'::jsonb,'workflow_integrity'),
  ('production_director','executive','Production Director','Own project-level creative brief and delivery plan','["ceo_orchestrator"]'::jsonb,'["project.read","brief.write"]'::jsonb,'brief_completeness'),
  ('task_allocator','executive','Task Allocation Agent','Resolve dependencies and assign eligible tasks','["ceo_orchestrator"]'::jsonb,'["task.read","task.assign"]'::jsonb,'dependency_validity'),
  ('workflow_controller','executive','Workflow Controller','Enforce state transitions, retries and idempotency','["task_allocator"]'::jsonb,'["workflow.transition"]'::jsonb,'state_machine_validity'),
  ('budget_controller','executive','Budget Controller','Block paid work unless explicitly approved','["ceo_orchestrator"]'::jsonb,'["budget.read","budget.enforce"]'::jsonb,'spend_guardrail'),
  ('agent_evaluator','executive','Agent Performance Evaluator','Measure output validity and task outcomes','["workflow_controller"]'::jsonb,'["evaluation.write"]'::jsonb,'evaluation_schema'),
  ('destination_researcher','research','Destination Researcher','Research destination overview and source trail','[]'::jsonb,'["research.search"]'::jsonb,'source_coverage'),
  ('geography_researcher','research','Geography Researcher','Verify geographic and environmental claims','["destination_researcher"]'::jsonb,'["research.search"]'::jsonb,'claim_traceability'),
  ('history_researcher','research','History Researcher','Research historical claims with dated sources','["destination_researcher"]'::jsonb,'["research.search"]'::jsonb,'historical_citation_coverage'),
  ('culture_researcher','research','Culture Researcher','Research cultural context respectfully','["destination_researcher"]'::jsonb,'["research.search"]'::jsonb,'cultural_source_quality'),
  ('science_researcher','research','Scientific Researcher','Verify scientific and natural-history explanations','["destination_researcher"]'::jsonb,'["research.search"]'::jsonb,'scientific_citation_coverage'),
  ('reference_researcher','research','Reference Researcher','Find licensed or public-domain visual references','["destination_researcher"]'::jsonb,'["asset.search"]'::jsonb,'provenance_completeness'),
  ('fact_verifier','research','Fact Verification Agent','Match factual script claims to sources; flag uncertainty','["geography_researcher","history_researcher","culture_researcher","science_researcher"]'::jsonb,'["research.verify"]'::jsonb,'claim_source_match'),
  ('film_concept','creative','Film Concept Director','Create original concept, audience and editorial angle','["fact_verifier"]'::jsonb,'["creative.draft"]'::jsonb,'brief_alignment'),
  ('screenwriter','creative','Screenwriter','Write original documentary script','["film_concept"]'::jsonb,'["creative.draft"]'::jsonb,'script_structure'),
  ('story_architect','creative','Story Architect','Shape narrative arc and pacing','["screenwriter"]'::jsonb,'["creative.draft"]'::jsonb,'narrative_coherence'),
  ('documentary_narrator','creative','Documentary Narrator','Prepare narration-ready language and pronunciation notes','["story_architect"]'::jsonb,'["creative.draft"]'::jsonb,'readability'),
  ('storyboard_director','creative','Storyboard Director','Convert script into scene and shot plan','["story_architect"]'::jsonb,'["storyboard.write"]'::jsonb,'scene_coverage'),
  ('continuity_agent','creative','Scene Continuity Agent','Track location, subject, weather and visual continuity','["storyboard_director"]'::jsonb,'["continuity.read","continuity.write"]'::jsonb,'continuity_consistency'),
  ('cinematography_director','creative','Cinematography Director','Specify shot size, lens intent, movement and exposure','["storyboard_director"]'::jsonb,'["shotlist.write"]'::jsonb,'shot_feasibility'),
  ('visual_reference','visual','Visual Reference Agent','Collect source-linked references and usage metadata','["reference_researcher","storyboard_director"]'::jsonb,'["asset.search"]'::jsonb,'license_metadata'),
  ('environment_designer','visual','Environment Designer','Describe physically plausible scene environments','["visual_reference"]'::jsonb,'["prompt.write"]'::jsonb,'environment_consistency'),
  ('character_consistency','visual','Character Consistency Agent','Maintain approved subject reference descriptions','["visual_reference"]'::jsonb,'["continuity.read"]'::jsonb,'identity_consistency'),
  ('image_generation','visual','Image Generation Agent','Request still generation through an approved adapter','["environment_designer","character_consistency"]'::jsonb,'["provider.image"]'::jsonb,'image_schema'),
  ('video_generation','visual','Video Generation Agent','Request video generation through an approved adapter','["image_generation","cinematography_director"]'::jsonb,'["provider.video"]'::jsonb,'video_capability_match'),
  ('camera_motion','visual','Camera Motion Agent','Validate movement against shot and scene constraints','["cinematography_director"]'::jsonb,'["prompt.write"]'::jsonb,'motion_feasibility'),
  ('lighting_supervisor','visual','Lighting Supervisor','Specify natural and physically consistent lighting','["environment_designer"]'::jsonb,'["prompt.write"]'::jsonb,'lighting_continuity'),
  ('vfx_supervisor','visual','VFX Supervisor','Review visual effects needs and synthetic-media disclosure','["video_generation"]'::jsonb,'["quality.review"]'::jsonb,'artifact_disclosure'),
  ('voice_producer','audio','Voice Production Agent','Prepare narration audio using configured permitted voice tools','["documentary_narrator"]'::jsonb,'["provider.audio"]'::jsonb,'audio_integrity'),
  ('multilingual_narrator','audio','Multilingual Narration Agent','Localise narration for English, Hindi and Marathi','["documentary_narrator"]'::jsonb,'["creative.localize"]'::jsonb,'language_quality'),
  ('music_supervisor','audio','Music Supervisor','Select original or licensed music only','["storyboard_director"]'::jsonb,'["asset.search"]'::jsonb,'music_rights'),
  ('sound_designer','audio','Sound Effects Designer','Plan sound effects with source and licence records','["storyboard_director"]'::jsonb,'["asset.search"]'::jsonb,'sound_provenance'),
  ('environmental_audio','audio','Environmental Audio Agent','Prepare appropriate ambient sound plan','["sound_designer"]'::jsonb,'["audio.mix"]'::jsonb,'ambience_fit'),
  ('audio_mixer','audio','Audio Mixing Engineer','Mix narration, ambience and licensed music','["voice_producer","music_supervisor","environmental_audio"]'::jsonb,'["audio.mix"]'::jsonb,'loudness_and_clipping'),
  ('video_editor','postproduction','Video Editor','Assemble approved assets into an edit decision list','["video_generation","audio_mixer"]'::jsonb,'["render.plan"]'::jsonb,'timeline_integrity'),
  ('colour_grader','postproduction','Colour Grading Agent','Create consistent grade instructions and validate output','["video_editor"]'::jsonb,'["render.grade"]'::jsonb,'shot_match'),
  ('subtitle_agent','postproduction','Subtitle Agent','Generate and validate timed subtitles','["documentary_narrator","video_editor"]'::jsonb,'["subtitle.write"]'::jsonb,'timing_and_language'),
  ('thumbnail_designer','postproduction','Thumbnail Designer','Prepare original thumbnail brief and asset','["film_concept"]'::jsonb,'["thumbnail.write"]'::jsonb,'thumbnail_policy'),
  ('trailer_editor','postproduction','Trailer Editor','Create short-form cutdown plan from approved master','["video_editor"]'::jsonb,'["render.plan"]'::jsonb,'source_alignment'),
  ('render_supervisor','postproduction','Rendering Supervisor','Validate render profile and FFmpeg job results','["video_editor","colour_grader","subtitle_agent"]'::jsonb,'["render.execute"]'::jsonb,'render_validation'),
  ('cinematic_inspector','quality_publishing','Cinematic Quality Inspector','Score image and sequence quality; flag uncertain results','["render_supervisor"]'::jsonb,'["quality.review"]'::jsonb,'quality_report_schema'),
  ('motion_inspector','quality_publishing','Physics and Motion Inspector','Flag visible motion and physical plausibility defects','["render_supervisor"]'::jsonb,'["quality.review"]'::jsonb,'motion_defect_rate'),
  ('visual_continuity_inspector','quality_publishing','Visual Continuity Inspector','Check scene-to-scene continuity','["render_supervisor"]'::jsonb,'["quality.review"]'::jsonb,'continuity_defects'),
  ('audio_inspector','quality_publishing','Audio Quality Inspector','Check audio levels, clipping and sync','["render_supervisor"]'::jsonb,'["quality.review"]'::jsonb,'audio_validation'),
  ('copyright_inspector','quality_publishing','Copyright and Licensing Inspector','Require provenance and licence evidence for every asset','["render_supervisor"]'::jsonb,'["rights.review"]'::jsonb,'rights_completeness'),
  ('seo_agent','quality_publishing','SEO Agent','Prepare platform metadata drafts','["render_supervisor"]'::jsonb,'["metadata.write"]'::jsonb,'metadata_completeness'),
  ('human_approval','quality_publishing','Human Approval Coordinator','Bind approval to exact immutable asset and metadata hashes','["cinematic_inspector","motion_inspector","visual_continuity_inspector","audio_inspector","copyright_inspector","seo_agent"]'::jsonb,'["approval.request"]'::jsonb,'approval_hash_binding'),
  ('youtube_publisher','quality_publishing','YouTube Publishing Coordinator','Prepare upload only after valid human approval and OAuth','["human_approval"]'::jsonb,'["youtube.publish"]'::jsonb,'approval_and_oauth_gate'),
  ('analytics_agent','quality_publishing','Analytics Agent','Summarise available channel performance data','["youtube_publisher"]'::jsonb,'["analytics.read"]'::jsonb,'metric_provenance')
on conflict (agent_key) do update set
 team=excluded.team,display_name=excluded.display_name,purpose=excluded.purpose,
 depends_on=excluded.depends_on,permitted_tools=excluded.permitted_tools,
 evaluation_key=excluded.evaluation_key,updated_at=now();

create table if not exists public.beautiful_earth_projects (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id) on delete cascade,
 business_id uuid not null references public.business_profiles(id) on delete cascade,
 created_by uuid not null default auth.uid() references auth.users(id),
 title text not null check (char_length(btrim(title)) between 1 and 180),
 channel_profile text not null check (channel_profile in ('beautiful_earth_ai_en','dharati_par_jannat_hi','beautiful_earth_ai_mr')),
 content_type text not null default 'documentary' check (content_type in ('short','documentary','destination_film','nature_film','culture_film','history_film','geography_explainer','series')),
 language_code text not null default 'en' check (language_code in ('en','hi','mr')),
 target_duration_seconds integer not null default 600 check (target_duration_seconds between 15 and 14400),
 aspect_ratio text not null default '16:9' check (aspect_ratio in ('16:9','9:16','1:1')),
 target_resolution text not null default '1080p' check (target_resolution in ('1080p','4k','8k')),
 status text not null default 'draft' check (status in ('draft','research','script','storyboard','production','editing','quality_review','awaiting_approval','approved','rejected','archived')),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists beautiful_earth_projects_business_created_idx on public.beautiful_earth_projects(business_id,created_at desc);

create table if not exists public.beautiful_earth_scenes (
 id uuid primary key default gen_random_uuid(),
 project_id uuid not null references public.beautiful_earth_projects(id) on delete cascade,
 owner_id uuid not null references auth.users(id) on delete cascade,
 business_id uuid not null references public.business_profiles(id) on delete cascade,
 scene_number integer not null check (scene_number between 1 and 1000),
 title text not null check (char_length(btrim(title)) between 1 and 180),
 narration text not null default '' check (char_length(narration)<=10000),
 visual_prompt text not null default '' check (char_length(visual_prompt)<=12000),
 camera_plan jsonb not null default '{}'::jsonb check (jsonb_typeof(camera_plan)='object'),
 continuity_refs jsonb not null default '[]'::jsonb check (jsonb_typeof(continuity_refs)='array'),
 duration_seconds numeric(8,2) not null default 5 check (duration_seconds between 0.5 and 600),
 status text not null default 'planned' check (status in ('planned','prompt_ready','queued','generating','generated','needs_review','approved','rejected','failed')),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(project_id,scene_number),
 unique(id,business_id)
);
create index if not exists beautiful_earth_scenes_project_idx on public.beautiful_earth_scenes(project_id,scene_number);

create table if not exists public.beautiful_earth_assets (
 id uuid primary key default gen_random_uuid(),
 project_id uuid not null references public.beautiful_earth_projects(id) on delete cascade,
 scene_id uuid,
 owner_id uuid not null references auth.users(id) on delete cascade,
 business_id uuid not null references public.business_profiles(id) on delete cascade,
 asset_type text not null check (asset_type in ('reference_image','generated_image','generated_video','licensed_video','voiceover','music','sound_effect','subtitle','thumbnail','final_render')),
 source_url text,
 storage_path text,
 provider text,
 model_id text,
 content_sha256 text check (content_sha256 is null or content_sha256 ~ '^[a-f0-9]{64}$'),
 is_synthetic boolean not null default false,
 licence_name text,
 licence_url text,
 creator_attribution text,
 rights_review_status text not null default 'pending' check (rights_review_status in ('pending','verified','restricted','rejected')),
 metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata)='object'),
 created_at timestamptz not null default now(),
 constraint beautiful_earth_assets_scene_business_fk foreign key(scene_id,business_id) references public.beautiful_earth_scenes(id,business_id) on delete cascade,
 check (source_url is null or source_url ~ '^https://'),
 check (storage_path is null or char_length(storage_path)<=1000)
);
create index if not exists beautiful_earth_assets_project_idx on public.beautiful_earth_assets(project_id,created_at desc);

create table if not exists public.beautiful_earth_approvals (
 id uuid primary key default gen_random_uuid(),
 project_id uuid not null references public.beautiful_earth_projects(id) on delete cascade,
 owner_id uuid not null references auth.users(id) on delete cascade,
 business_id uuid not null references public.business_profiles(id) on delete cascade,
 video_sha256 text not null check (video_sha256 ~ '^[a-f0-9]{64}$'),
 metadata_sha256 text not null check (metadata_sha256 ~ '^[a-f0-9]{64}$'),
 status text not null default 'pending' check (status in ('pending','approved','rejected','expired','invalidated')),
 requested_by uuid not null references auth.users(id),
 decided_by uuid references auth.users(id),
 requested_at timestamptz not null default now(),
 decided_at timestamptz,
 expires_at timestamptz not null default (now()+interval '7 days'),
 decision_note text check (decision_note is null or char_length(decision_note)<=2000),
 check ((status in ('approved','rejected') and decided_by is not null and decided_at is not null) or status not in ('approved','rejected'))
);
create index if not exists beautiful_earth_approvals_project_idx on public.beautiful_earth_approvals(project_id,requested_at desc);

alter table public.beautiful_earth_agent_registry enable row level security;
alter table public.beautiful_earth_projects enable row level security;
alter table public.beautiful_earth_scenes enable row level security;
alter table public.beautiful_earth_assets enable row level security;
alter table public.beautiful_earth_approvals enable row level security;

revoke all on public.beautiful_earth_agent_registry from public,anon,authenticated;
grant select on public.beautiful_earth_agent_registry to authenticated;
create policy beautiful_earth_registry_read on public.beautiful_earth_agent_registry for select to authenticated using (enabled);

create policy beautiful_earth_projects_select on public.beautiful_earth_projects for select to authenticated
 using (private.has_business_permission(business_id,'campaigns') and private.business_row_owned_by_business(business_id,owner_id));
create policy beautiful_earth_projects_insert on public.beautiful_earth_projects for insert to authenticated
 with check (created_by=(select auth.uid()) and status='draft' and private.has_business_permission(business_id,'campaigns') and private.business_row_owned_by_business(business_id,owner_id));
create policy beautiful_earth_projects_update on public.beautiful_earth_projects for update to authenticated
 using (status not in ('approved','archived') and private.has_business_permission(business_id,'campaigns') and private.business_row_owned_by_business(business_id,owner_id))
 with check (status not in ('approved','archived') and private.has_business_permission(business_id,'campaigns') and private.business_row_owned_by_business(business_id,owner_id));
create policy beautiful_earth_projects_delete on public.beautiful_earth_projects for delete to authenticated
 using (status='draft' and private.has_business_permission(business_id,'campaigns') and private.business_row_owned_by_business(business_id,owner_id));

create policy beautiful_earth_scenes_select on public.beautiful_earth_scenes for select to authenticated
 using (private.has_business_permission(business_id,'campaigns') and private.business_row_owned_by_business(business_id,owner_id));
create policy beautiful_earth_scenes_insert on public.beautiful_earth_scenes for insert to authenticated
 with check (private.has_business_permission(business_id,'campaigns') and private.business_row_owned_by_business(business_id,owner_id)
 and exists(select 1 from public.beautiful_earth_projects p where p.id=project_id and p.business_id=business_id and p.owner_id=owner_id));
create policy beautiful_earth_scenes_update on public.beautiful_earth_scenes for update to authenticated
 using (status not in ('approved') and private.has_business_permission(business_id,'campaigns') and private.business_row_owned_by_business(business_id,owner_id))
 with check (status not in ('approved') and private.has_business_permission(business_id,'campaigns') and private.business_row_owned_by_business(business_id,owner_id));
create policy beautiful_earth_scenes_delete on public.beautiful_earth_scenes for delete to authenticated
 using (status in ('planned','prompt_ready') and private.has_business_permission(business_id,'campaigns') and private.business_row_owned_by_business(business_id,owner_id));

create policy beautiful_earth_assets_select on public.beautiful_earth_assets for select to authenticated
 using (private.has_business_permission(business_id,'campaigns') and private.business_row_owned_by_business(business_id,owner_id));
create policy beautiful_earth_assets_insert on public.beautiful_earth_assets for insert to authenticated
 with check (private.has_business_permission(business_id,'campaigns') and private.business_row_owned_by_business(business_id,owner_id)
 and exists(select 1 from public.beautiful_earth_projects p where p.id=project_id and p.business_id=business_id and p.owner_id=owner_id));
create policy beautiful_earth_assets_update on public.beautiful_earth_assets for update to authenticated
 using (rights_review_status<>'verified' and private.has_business_permission(business_id,'campaigns') and private.business_row_owned_by_business(business_id,owner_id))
 with check (private.has_business_permission(business_id,'campaigns') and private.business_row_owned_by_business(business_id,owner_id));
create policy beautiful_earth_assets_delete on public.beautiful_earth_assets for delete to authenticated
 using (rights_review_status<>'verified' and private.has_business_permission(business_id,'campaigns') and private.business_row_owned_by_business(business_id,owner_id));

create policy beautiful_earth_approvals_select on public.beautiful_earth_approvals for select to authenticated
 using (private.has_business_permission(business_id,'campaigns') and private.business_row_owned_by_business(business_id,owner_id));
create policy beautiful_earth_approvals_insert on public.beautiful_earth_approvals for insert to authenticated
 with check (requested_by=(select auth.uid()) and status='pending' and decided_by is null and decided_at is null
 and private.has_business_permission(business_id,'campaigns') and private.business_row_owned_by_business(business_id,owner_id));
create policy beautiful_earth_approvals_update on public.beautiful_earth_approvals for update to authenticated
 using (status='pending' and private.has_business_permission(business_id,'campaigns') and private.business_row_owned_by_business(business_id,owner_id)
 and (select role from public.get_business_access(business_id)) in ('owner','admin','manager'))
 with check (status in ('approved','rejected','invalidated') and decided_by=(select auth.uid())
 and private.has_business_permission(business_id,'campaigns') and private.business_row_owned_by_business(business_id,owner_id));

-- Authenticated business members may enqueue work only for registered agents and their own tenant.
create or replace function public.beautiful_earth_enqueue_agent_task(
 p_business_id uuid,
 p_agent_key text,
 p_payload jsonb default '{}'::jsonb,
 p_idempotency_key text default null,
 p_priority smallint default 0
) returns uuid
language plpgsql security definer
set search_path=pg_catalog,public,private,auth
as $$
declare v_access record; v_task_id uuid; v_payload jsonb;
begin
 if auth.uid() is null then raise exception 'authentication required' using errcode='42501'; end if;
 if p_payload is null or jsonb_typeof(p_payload)<>'object' then raise exception 'payload must be an object' using errcode='22023'; end if;
 if not exists(select 1 from public.beautiful_earth_agent_registry where agent_key=p_agent_key and enabled) then
   raise exception 'unknown or disabled Beautiful Earth agent' using errcode='22023';
 end if;
 select * into v_access from public.get_business_access(p_business_id);
 if not found or v_access.owner_id is null or v_access.role not in ('owner','admin','manager') then
   raise exception 'business owner, admin or manager access required' using errcode='42501';
 end if;
 if p_priority is null or p_priority not between -100 and 100 then raise exception 'priority out of range' using errcode='22023'; end if;
 if p_idempotency_key is not null and char_length(p_idempotency_key) not between 8 and 200 then raise exception 'invalid idempotency key' using errcode='22023'; end if;
 v_payload:=jsonb_build_object('agent_key',p_agent_key,'agent_version','1.0.0','input',p_payload,'requested_by',auth.uid());
 insert into public.agent_tasks(owner_id,business_id,created_by,task_type,payload,priority,max_attempts,idempotency_key)
 values(v_access.owner_id,p_business_id,auth.uid(),'beautiful_earth.agent.execute',v_payload,p_priority,3,p_idempotency_key)
 on conflict (business_id,idempotency_key) where idempotency_key is not null do nothing
 returning id into v_task_id;
 if v_task_id is null and p_idempotency_key is not null then
   select id into v_task_id from public.agent_tasks
    where business_id=p_business_id and idempotency_key=p_idempotency_key;
 end if;
 return v_task_id;
end;
$$;
revoke all on function public.beautiful_earth_enqueue_agent_task(uuid,text,jsonb,text,smallint) from public,anon;
grant execute on function public.beautiful_earth_enqueue_agent_task(uuid,text,jsonb,text,smallint) to authenticated;

comment on table public.beautiful_earth_agent_registry is 'Declarative specialist agent catalogue; entries are not evidence of deployed workers.';
comment on table public.beautiful_earth_projects is 'Tenant-scoped Beautiful Earth AI production projects.';
comment on table public.beautiful_earth_scenes is 'Versionable scene planning records for Beautiful Earth AI.';
comment on table public.beautiful_earth_assets is 'Media provenance, source and licence metadata; does not itself store media binaries.';
comment on table public.beautiful_earth_approvals is 'Human decisions bound to immutable final-video and metadata SHA-256 hashes.';
comment on function public.beautiful_earth_enqueue_agent_task(uuid,text,jsonb,text,smallint) is 'Queues a registered agent task for an authorised tenant; worker execution is a separate deployment.';
