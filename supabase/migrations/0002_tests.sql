create table public.tests (
    id uuid primary key default gen_random_uuid(),
    user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
    name text not null check (length(btrim(name)) > 0),
    num_questions int not null check (num_questions > 0),
    time_minutes int not null check (time_minutes > 0),
    test_date date not null default current_date,
    created_at timestamptz not null default now(),
    updated_at timestamptz not null default now(),
    unique (user_id, id)
);
create function public.valid_math_chapter_keys(k text []) returns boolean language sql immutable
set search_path = '' as $$
select coalesce(bool_and(x ~ '^math\.[a-z0-9-]+$'), true)
from unnest(k) as x $$;
create table public.test_plans (
    test_id uuid primary key,
    user_id uuid not null default auth.uid(),
    target_total_questions int check (target_total_questions >= 0),
    target_score int,
    target_time_chemistry int check (target_time_chemistry >= 0),
    target_time_physics int check (target_time_physics >= 0),
    target_time_math int check (target_time_math >= 0),
    target_questions_chemistry int check (target_questions_chemistry >= 0),
    target_questions_physics int check (target_questions_physics >= 0),
    target_questions_math int check (target_questions_math >= 0),
    target_chapters_math text [] not null default '{}' check (
        public.valid_math_chapter_keys(target_chapters_math)
    ),
    updated_at timestamptz not null default now(),
    foreign key (user_id, test_id) references public.tests (user_id, id) on delete cascade
);
create table public.test_analytics (
    test_id uuid primary key,
    user_id uuid not null default auth.uid(),
    total_questions_attempted int not null default 0 check (total_questions_attempted >= 0),
    total_score int not null default 0,
    time_chemistry int not null default 0 check (time_chemistry >= 0),
    time_physics int not null default 0 check (time_physics >= 0),
    time_math int not null default 0 check (time_math >= 0),
    questions_attempted_chemistry int not null default 0 check (questions_attempted_chemistry >= 0),
    questions_attempted_physics int not null default 0 check (questions_attempted_physics >= 0),
    questions_attempted_math int not null default 0 check (questions_attempted_math >= 0),
    total_errors int not null default 0 check (total_errors >= 0),
    error_count_physics int not null default 0 check (error_count_physics >= 0),
    error_count_chemistry int not null default 0 check (error_count_chemistry >= 0),
    error_count_mathematics int not null default 0 check (error_count_mathematics >= 0),
    updated_at timestamptz not null default now(),
    foreign key (user_id, test_id) references public.tests (user_id, id) on delete cascade
);
create table public.test_chapter_results (
    test_id uuid not null,
    chapter_key text not null,
    user_id uuid not null default auth.uid(),
    subject text not null check (subject in ('math', 'phy', 'chem')),
    errors int not null default 0 check (errors >= 0),
    not_attempted int not null default 0 check (not_attempted >= 0),
    correct int not null default 0 check (correct >= 0),
    updated_at timestamptz not null default now(),
    primary key (test_id, chapter_key),
    foreign key (user_id, test_id) references public.tests (user_id, id) on delete cascade,
    check (chapter_key ~ '^(math|phy|chem)\.[a-z0-9-]+$'),
    check (split_part(chapter_key, '.', 1) = subject)
);
create index on public.tests (user_id, test_date);
create index on public.test_chapter_results (user_id, chapter_key);
create trigger t_upd before
update on public.tests for each row execute function public.set_updated_at();
create trigger t_upd before
update on public.test_plans for each row execute function public.set_updated_at();
create trigger t_upd before
update on public.test_analytics for each row execute function public.set_updated_at();
create trigger t_upd before
update on public.test_chapter_results for each row execute function public.set_updated_at();
alter table public.tests enable row level security;
alter table public.test_plans enable row level security;
alter table public.test_analytics enable row level security;
alter table public.test_chapter_results enable row level security;
create policy own on public.tests for all to authenticated using (
    (
        select auth.uid()
    ) = user_id
) with check (
    (
        select auth.uid()
    ) = user_id
);
create policy own on public.test_plans for all to authenticated using (
    (
        select auth.uid()
    ) = user_id
) with check (
    (
        select auth.uid()
    ) = user_id
);
create policy own on public.test_analytics for all to authenticated using (
    (
        select auth.uid()
    ) = user_id
) with check (
    (
        select auth.uid()
    ) = user_id
);
create policy own on public.test_chapter_results for all to authenticated using (
    (
        select auth.uid()
    ) = user_id
) with check (
    (
        select auth.uid()
    ) = user_id
);
revoke all on public.tests,
public.test_plans,
public.test_analytics,
public.test_chapter_results
from anon;
grant select,
    insert,
    update,
    delete on public.tests,
    public.test_plans,
    public.test_analytics,
    public.test_chapter_results to authenticated;