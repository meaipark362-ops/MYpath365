-- ============================================================================
-- MyPath365 Supabase Schema & Row Level Security (RLS)
-- Supabase Dashboard > SQL Editor에 그대로 붙여넣고 Run을 클릭하세요.
-- ============================================================================

-- 1. 페이지 저장 테이블 생성
create table if not exists public.pages (
  slug text primary key,
  id text not null,
  title text not null,
  parent_id text,
  icon text default '',
  page_order integer default 0,
  metadata jsonb not null default '{}'::jsonb,
  blocks jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

-- 2. updated_at 자동 갱신 트리거
create or replace function public.handle_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists on_pages_updated on public.pages;
create trigger on_pages_updated
  before update on public.pages
  for each row
  execute function public.handle_updated_at();

-- 3. 테이블 접근 권한 부여 (새 Supabase 프로젝트 기본 권한 대응)
grant select on table public.pages to anon;
grant select, insert, update, delete on table public.pages to authenticated;

-- 4. Row Level Security (RLS) 활성화 — "읽기는 모두 허용, 쓰기는 인증된 나만 허용"
alter table public.pages enable row level security;

-- 누구나 페이지 조회 가능
drop policy if exists "Public pages are viewable by everyone" on public.pages;
create policy "Public pages are viewable by everyone"
  on public.pages
  for select
  to anon, authenticated
  using (true);

-- 로그인된 관리자(인증 사용자)만 생성 가능
-- (선택) 특정 이메일 1명만 허용하려면 using/with check에
-- and auth.jwt() ->> 'email' = '본인이메일@example.com' 조건을 추가하세요.
drop policy if exists "Authenticated admin can insert pages" on public.pages;
create policy "Authenticated admin can insert pages"
  on public.pages
  for insert
  to authenticated
  with check (auth.uid() is not null);

-- 로그인된 관리자만 수정 가능
drop policy if exists "Authenticated admin can update pages" on public.pages;
create policy "Authenticated admin can update pages"
  on public.pages
  for update
  to authenticated
  using (auth.uid() is not null)
  with check (auth.uid() is not null);

-- 로그인된 관리자만 삭제 가능
drop policy if exists "Authenticated admin can delete pages" on public.pages;
create policy "Authenticated admin can delete pages"
  on public.pages
  for delete
  to authenticated
  using (auth.uid() is not null);
