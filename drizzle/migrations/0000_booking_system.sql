create type public.app_role as enum ('admin');
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role public.app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;
create policy "own roles readable" on public.user_roles for select to authenticated using (user_id = auth.uid());

create or replace function public.has_role(_user_id uuid, _role public.app_role)
returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.user_roles where user_id = _user_id and role = _role) $$;

create or replace function public.grant_team_admin()
returns trigger language plpgsql security definer set search_path = public
as $$
begin
  if lower(new.email) = 'info.ocdp@gmail.com' then
    insert into public.user_roles(user_id, role) values (new.id, 'admin') on conflict do nothing;
  end if;
  return new;
end $$;
create trigger on_auth_user_created_team after insert on auth.users for each row execute function public.grant_team_admin();

create table public.opening_hours (
  weekday smallint primary key check (weekday between 0 and 6),
  is_open boolean not null default false,
  open_time time not null default '09:00',
  close_time time not null default '18:00',
  updated_at timestamptz not null default now()
);
grant select on public.opening_hours to anon, authenticated;
grant update on public.opening_hours to authenticated;
grant all on public.opening_hours to service_role;
alter table public.opening_hours enable row level security;
create policy "hours public read" on public.opening_hours for select to anon, authenticated using (true);
create policy "admins update hours" on public.opening_hours for update to authenticated using (public.has_role(auth.uid(), 'admin')) with check (public.has_role(auth.uid(), 'admin'));
insert into public.opening_hours (weekday, is_open) values (0,false),(1,true),(2,true),(3,true),(4,true),(5,true),(6,false);

create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  practitioner text not null,
  location text not null,
  care text not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  first_name text not null,
  last_name text not null,
  birth_date date not null,
  address text not null,
  phone text not null,
  email text,
  referral text not null,
  referral_other text,
  notes text,
  calendar_event_id text
);
grant select on public.bookings to authenticated;
grant all on public.bookings to service_role;
alter table public.bookings enable row level security;
create policy "admins read bookings" on public.bookings for select to authenticated using (public.has_role(auth.uid(), 'admin'));