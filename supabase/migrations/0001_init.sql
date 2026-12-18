create or replace function public.set_updated_at() returns trigger language plpgsql
set search_path = '' as $$ begin new.updated_at = now();
return new;
end $$;
create table public.profiles (
    id uuid primary key references auth.users(id) on delete cascade,
    display_name text,
    exam_date date,
    seeded_at timestamptz,
    created_at timestamptz not null default now()
);
create table public.chapters (
    user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
    key text not null,
    subject text not null check (subject in ('math', 'phy', 'chem')),
    position int not null default 0,
    name text not null check (length(btrim(name)) > 0),
    default_priority text check (default_priority in ('high', 'medium', 'low')),
    priority_override text check (priority_override in ('high', 'medium', 'low')),
    formulae_status text not null default 'not_started' check (
        formulae_status in ('not_started', 'in_progress', 'done')
    ),
    pyq_practice_status text not null default 'not_started' check (
        pyq_practice_status in ('not_started', 'in_progress', 'done')
    ),
    errors_status text not null default 'not_started' check (
        errors_status in ('not_started', 'in_progress', 'done')
    ),
    questions_given int not null default 0 check (questions_given >= 0),
    questions_attempted int not null default 0 check (questions_attempted >= 0),
    mistakes int not null default 0 check (mistakes >= 0),
    notes text,
    is_custom boolean not null default false,
    updated_at timestamptz not null default now(),
    primary key (user_id, key),
    check (key ~ '^(math|phy|chem)\.[a-z0-9-]+$'),
    check (split_part(key, '.', 1) = subject)
);
create table public.topics (
    user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
    key text not null,
    chapter_key text not null,
    position int not null default 0,
    name text not null check (length(btrim(name)) > 0),
    default_priority text check (default_priority in ('high', 'medium', 'low')),
    priority_override text check (priority_override in ('high', 'medium', 'low')),
    practice_status text not null default 'not_started' check (
        practice_status in ('not_started', 'in_progress', 'done')
    ),
    notes text,
    is_custom boolean not null default false,
    updated_at timestamptz not null default now(),
    primary key (user_id, key),
    foreign key (user_id, chapter_key) references public.chapters (user_id, key) on delete cascade,
    check (
        key ~ '^(math|phy|chem)\.[a-z0-9-]+\.[a-z0-9-]+$'
    ),
    check (key like chapter_key || '.%')
);
create table public.subtopics (
    user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
    key text not null,
    topic_key text not null,
    position int not null default 0,
    name text not null check (length(btrim(name)) > 0),
    is_done boolean not null default false,
    added boolean not null default false,
    notes text,
    is_custom boolean not null default false,
    updated_at timestamptz not null default now(),
    primary key (user_id, key),
    foreign key (user_id, topic_key) references public.topics (user_id, key) on delete cascade,
    check (
        key ~ '^(math|phy|chem)\.[a-z0-9-]+\.[a-z0-9-]+\.[a-z0-9-]+$'
    ),
    check (key like topic_key || '.%')
);
create index on public.chapters (user_id, subject);
create index on public.topics (user_id, chapter_key);
create index on public.subtopics (user_id, topic_key);
create trigger t_upd before
update on public.chapters for each row execute function public.set_updated_at();
create trigger t_upd before
update on public.topics for each row execute function public.set_updated_at();
create trigger t_upd before
update on public.subtopics for each row execute function public.set_updated_at();
alter table public.profiles enable row level security;
alter table public.chapters enable row level security;
alter table public.topics enable row level security;
alter table public.subtopics enable row level security;
create policy own on public.profiles for all to authenticated using (
    (
        select auth.uid()
    ) = id
) with check (
    (
        select auth.uid()
    ) = id
);
create policy own on public.chapters for all to authenticated using (
    (
        select auth.uid()
    ) = user_id
) with check (
    (
        select auth.uid()
    ) = user_id
);
create policy own on public.topics for all to authenticated using (
    (
        select auth.uid()
    ) = user_id
) with check (
    (
        select auth.uid()
    ) = user_id
);
create policy own on public.subtopics for all to authenticated using (
    (
        select auth.uid()
    ) = user_id
) with check (
    (
        select auth.uid()
    ) = user_id
);
revoke all on public.profiles,
public.chapters,
public.topics,
public.subtopics
from anon;
grant select,
    insert,
    update on public.profiles to authenticated;
grant select,
    insert,
    update,
    delete on public.chapters,
    public.topics,
    public.subtopics to authenticated;
create function public.handle_new_user() returns trigger language plpgsql security definer
set search_path = '' as $$ begin
insert into public.profiles (id)
values (new.id) on conflict do nothing;
return new;
end $$;
create trigger on_auth_user_created
after
insert on auth.users for each row execute function public.handle_new_user();