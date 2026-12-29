-- Studio Rosely Lebarch — esquema do banco (Supabase / Postgres)
-- Rode este script inteiro em: Supabase Studio → SQL Editor → New query → Run
--
-- Este arquivo já cria o esquema final (com suporte a múltiplas
-- profissionais). Se seu banco já existia antes disso, use os arquivos
-- migration_002_*.sql e migration_003_*.sql em vez de rodar este de novo.
--
-- IMPORTANTE: antes de rodar, crie os logins das profissionais em
-- Authentication → Users → Add user (marque "Auto Confirm User"):
--   roselebarch@gmail.com  (será a administradora)
--   bete@gmail.com         (será profissional comum)
-- Se usar e-mails diferentes, troque abaixo antes de rodar.

create extension if not exists "pgcrypto";

-- ==========================================================
-- Tabelas
-- ==========================================================

create table if not exists professionals (
  id uuid primary key default gen_random_uuid(),
  email text not null unique,
  name text not null,
  whatsapp text not null default '',
  infinite_tag text,
  role text not null default 'staff' check (role in ('admin', 'staff')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists services (
  id text primary key,
  professional_id uuid not null references professionals(id),
  category_id text not null,
  name text not null,
  description text not null default '',
  duration_min integer not null check (duration_min > 0),
  price numeric(10, 2) not null check (price >= 0),
  active boolean not null default true
);

create table if not exists professional_hours (
  professional_id uuid primary key references professionals(id),
  business_hours jsonb not null
);

create table if not exists blocked_dates (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid not null references professionals(id),
  date date not null,
  reason text,
  constraint blocked_dates_date_professional_key unique (date, professional_id)
);

create table if not exists blocked_ranges (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid not null references professionals(id),
  date date not null,
  start_time text not null,
  end_time text not null,
  reason text,
  constraint blocked_ranges_time_order check (start_time < end_time)
);

-- Contas de clientes (login + perfil). auth_user_id fica nulo para
-- clientes cadastradas manualmente pela administradora, sem login próprio.
create table if not exists clients (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique references auth.users(id) on delete set null,
  name text not null,
  whatsapp text not null,
  email text,
  active boolean not null default true,
  deletion_requested_at timestamptz,
  privacy_version_accepted text,
  privacy_accepted_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists appointments (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid not null references professionals(id),
  client_id uuid references clients(id),
  service_ids text[] not null,
  date date not null,
  start_time text not null,
  end_time text not null,
  client_name text not null,
  client_phone text not null,
  notes text,
  status text not null default 'confirmado' check (status in ('confirmado', 'cancelado')),
  created_at timestamptz not null default now()
);

-- Registro de tentativas de login, usado pela Edge Function
-- "secure-login" para bloquear temporariamente após várias tentativas
-- incorretas seguidas. Só a função (chave de serviço) acessa esta
-- tabela — nenhuma política de RLS é criada de propósito.
create table if not exists login_attempts (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  success boolean not null,
  created_at timestamptz not null default now()
);

-- Guarda quem alterou o quê (e quando) em agendamentos e profissionais —
-- preenchido automaticamente por gatilhos no banco (ver mais abaixo).
create table if not exists audit_log (
  id uuid primary key default gen_random_uuid(),
  actor_email text,
  action text not null check (action in ('insert', 'update', 'delete')),
  entity_type text not null,
  entity_id uuid not null,
  changes jsonb,
  created_at timestamptz not null default now()
);

-- Avisos para as profissionais: cancelamento/novo agendamento feito pela
-- cliente, e solicitação de exclusão de conta — preenchido por gatilhos
-- (ver mais abaixo).
create table if not exists notifications (
  id uuid primary key default gen_random_uuid(),
  professional_id uuid not null references professionals(id),
  type text not null check (type in ('cancelamento', 'novo_agendamento', 'exclusao_solicitada')),
  message text not null,
  appointment_id uuid references appointments(id) on delete set null,
  client_id uuid references clients(id) on delete set null,
  created_at timestamptz not null default now(),
  read_at timestamptz
);

create index if not exists appointments_date_idx on appointments (date);
create index if not exists blocked_ranges_date_idx on blocked_ranges (date);
create index if not exists login_attempts_email_created_idx on login_attempts (lower(email), created_at desc);
create index if not exists audit_log_created_idx on audit_log (created_at desc);
create index if not exists notifications_professional_created_idx on notifications (professional_id, created_at desc);

-- ==========================================================
-- Row Level Security
-- ==========================================================

alter table professionals enable row level security;
alter table services enable row level security;
alter table professional_hours enable row level security;
alter table blocked_dates enable row level security;
alter table blocked_ranges enable row level security;
alter table appointments enable row level security;
alter table clients enable row level security;
alter table login_attempts enable row level security;
alter table audit_log enable row level security;
alter table notifications enable row level security;

-- Leitura pública (o site precisa mostrar profissionais, serviços,
-- horários e bloqueios para calcular a agenda disponível)
create policy "professionals_public_read" on professionals for select using (true);
create policy "services_public_read" on services for select using (true);
create policy "professional_hours_public_read" on professional_hours for select using (true);
create policy "blocked_dates_public_read" on blocked_dates for select using (true);
create policy "blocked_ranges_public_read" on blocked_ranges for select using (true);

-- Escrita: administradora mexe em tudo; cada profissional só mexe no que é dela
-- Nunca usar "for all" aqui: incluiria SELECT, e essa política consulta a
-- própria tabela professionals, causando recursão infinita em toda leitura.
create policy "professionals_admin_insert" on professionals for insert
  with check (exists (select 1 from professionals p where lower(p.email) = lower(auth.jwt() ->> 'email') and p.role = 'admin'));
create policy "professionals_admin_update" on professionals for update
  using (exists (select 1 from professionals p where lower(p.email) = lower(auth.jwt() ->> 'email') and p.role = 'admin'))
  with check (exists (select 1 from professionals p where lower(p.email) = lower(auth.jwt() ->> 'email') and p.role = 'admin'));
create policy "professionals_admin_delete" on professionals for delete
  using (exists (select 1 from professionals p where lower(p.email) = lower(auth.jwt() ->> 'email') and p.role = 'admin'));

create policy "services_admin_write" on services for all
  using (
    exists (select 1 from professionals p where lower(p.email) = lower(auth.jwt() ->> 'email') and p.role = 'admin')
    or professional_id = (select id from professionals where lower(email) = lower(auth.jwt() ->> 'email'))
  )
  with check (
    exists (select 1 from professionals p where lower(p.email) = lower(auth.jwt() ->> 'email') and p.role = 'admin')
    or professional_id = (select id from professionals where lower(email) = lower(auth.jwt() ->> 'email'))
  );

create policy "professional_hours_write" on professional_hours for all
  using (
    exists (select 1 from professionals p where lower(p.email) = lower(auth.jwt() ->> 'email') and p.role = 'admin')
    or professional_id = (select id from professionals where lower(email) = lower(auth.jwt() ->> 'email'))
  )
  with check (
    exists (select 1 from professionals p where lower(p.email) = lower(auth.jwt() ->> 'email') and p.role = 'admin')
    or professional_id = (select id from professionals where lower(email) = lower(auth.jwt() ->> 'email'))
  );

create policy "blocked_dates_admin_write" on blocked_dates for all
  using (
    exists (select 1 from professionals p where lower(p.email) = lower(auth.jwt() ->> 'email') and p.role = 'admin')
    or professional_id = (select id from professionals where lower(email) = lower(auth.jwt() ->> 'email'))
  )
  with check (
    exists (select 1 from professionals p where lower(p.email) = lower(auth.jwt() ->> 'email') and p.role = 'admin')
    or professional_id = (select id from professionals where lower(email) = lower(auth.jwt() ->> 'email'))
  );

create policy "blocked_ranges_admin_write" on blocked_ranges for all
  using (
    exists (select 1 from professionals p where lower(p.email) = lower(auth.jwt() ->> 'email') and p.role = 'admin')
    or professional_id = (select id from professionals where lower(email) = lower(auth.jwt() ->> 'email'))
  )
  with check (
    exists (select 1 from professionals p where lower(p.email) = lower(auth.jwt() ->> 'email') and p.role = 'admin')
    or professional_id = (select id from professionals where lower(email) = lower(auth.jwt() ->> 'email'))
  );

-- Agendamentos: só pode criar quem está logada (cliente dona do
-- agendamento) ou uma profissional/administradora (agendamento manual).
-- Leitura/edição: a mesma profissional/admin, ou a cliente dona do agendamento.
create policy "appointments_insert" on appointments for insert
  with check (
    exists (select 1 from professionals p where lower(p.email) = lower(auth.jwt() ->> 'email') and p.role = 'admin')
    or professional_id = (select id from professionals where lower(email) = lower(auth.jwt() ->> 'email'))
    or client_id = (select id from clients where auth_user_id = auth.uid())
  );

create policy "appointments_read" on appointments for select
  using (
    exists (select 1 from professionals p where lower(p.email) = lower(auth.jwt() ->> 'email') and p.role = 'admin')
    or professional_id = (select id from professionals where lower(email) = lower(auth.jwt() ->> 'email'))
    or client_id = (select id from clients where auth_user_id = auth.uid())
  );

-- Profissional/administradora: acesso total de edição. A cliente dona do
-- agendamento só pode marcá-lo como "cancelado" — nenhum outro campo pode
-- mudar numa atualização feita por ela (ver migration_006 para o motivo).
create policy "appointments_update_staff" on appointments for update
  using (
    exists (select 1 from professionals p where lower(p.email) = lower(auth.jwt() ->> 'email') and p.role = 'admin')
    or professional_id = (select id from professionals where lower(email) = lower(auth.jwt() ->> 'email'))
  )
  with check (
    exists (select 1 from professionals p where lower(p.email) = lower(auth.jwt() ->> 'email') and p.role = 'admin')
    or professional_id = (select id from professionals where lower(email) = lower(auth.jwt() ->> 'email'))
  );

-- Lê a linha antiga do agendamento sem passar pela RLS de novo (função
-- "security definer"), evitando recursão da política abaixo nela mesma.
create or replace function appointment_fields_match(
  p_id uuid,
  p_professional_id uuid,
  p_service_ids text[],
  p_date date,
  p_start_time text,
  p_end_time text,
  p_client_name text,
  p_client_phone text,
  p_client_id uuid,
  p_notes text
) returns boolean
language sql
security definer
set search_path = public
stable
as $$
  select exists (
    select 1 from appointments a2
    where a2.id = p_id
      and a2.professional_id = p_professional_id
      and a2.service_ids = p_service_ids
      and a2.date = p_date
      and a2.start_time = p_start_time
      and a2.end_time = p_end_time
      and a2.client_name = p_client_name
      and a2.client_phone = p_client_phone
      and a2.client_id = p_client_id
      and coalesce(a2.notes, '') = coalesce(p_notes, '')
  );
$$;

create policy "appointments_update_client_cancel" on appointments for update
  using (
    client_id = (select id from clients where auth_user_id = auth.uid())
  )
  with check (
    client_id = (select id from clients where auth_user_id = auth.uid())
    and status = 'cancelado'
    and appointment_fields_match(
      id, professional_id, service_ids, date, start_time, end_time,
      client_name, client_phone, client_id, notes
    )
  );

create policy "appointments_delete" on appointments for delete
  using (
    exists (select 1 from professionals p where lower(p.email) = lower(auth.jwt() ->> 'email') and p.role = 'admin')
    or professional_id = (select id from professionals where lower(email) = lower(auth.jwt() ->> 'email'))
  );

-- Clientes: cada uma só vê/edita a própria conta; a administradora vê e edita todas.
create policy "clients_self_read" on clients for select
  using (
    auth_user_id = auth.uid()
    or exists (select 1 from professionals p where lower(p.email) = lower(auth.jwt() ->> 'email') and p.role = 'admin')
  );

create policy "clients_self_insert" on clients for insert
  with check (
    auth_user_id = auth.uid()
    or exists (select 1 from professionals p where lower(p.email) = lower(auth.jwt() ->> 'email') and p.role = 'admin')
  );

create policy "clients_self_update" on clients for update
  using (
    auth_user_id = auth.uid()
    or exists (select 1 from professionals p where lower(p.email) = lower(auth.jwt() ->> 'email') and p.role = 'admin')
  )
  with check (
    auth_user_id = auth.uid()
    or exists (select 1 from professionals p where lower(p.email) = lower(auth.jwt() ->> 'email') and p.role = 'admin')
  );

-- Só a administradora lê o registro de auditoria.
create policy "audit_log_admin_read" on audit_log for select
  using (exists (select 1 from professionals p where lower(p.email) = lower(auth.jwt() ->> 'email') and p.role = 'admin'));

-- Notificações: cada profissional só vê/marca como lidas as suas; a
-- administradora vê e marca todas.
create policy "notifications_select" on notifications for select
  using (
    exists (select 1 from professionals p where lower(p.email) = lower(auth.jwt() ->> 'email') and p.role = 'admin')
    or professional_id = (select id from professionals where lower(email) = lower(auth.jwt() ->> 'email'))
  );

create policy "notifications_update" on notifications for update
  using (
    exists (select 1 from professionals p where lower(p.email) = lower(auth.jwt() ->> 'email') and p.role = 'admin')
    or professional_id = (select id from professionals where lower(email) = lower(auth.jwt() ->> 'email'))
  )
  with check (
    exists (select 1 from professionals p where lower(p.email) = lower(auth.jwt() ->> 'email') and p.role = 'admin')
    or professional_id = (select id from professionals where lower(email) = lower(auth.jwt() ->> 'email'))
  );

-- ==========================================================
-- Auditoria: grava quem alterou o quê em agendamentos e profissionais
-- ==========================================================

create or replace function log_audit_change() returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  actor text;
  diff jsonb;
begin
  actor := lower(auth.jwt() ->> 'email');

  if (tg_op = 'UPDATE') then
    select jsonb_object_agg(o.key, jsonb_build_object('de', o.value, 'para', n.value))
      into diff
      from jsonb_each(to_jsonb(OLD)) o
      join jsonb_each(to_jsonb(NEW)) n using (key)
      where o.value is distinct from n.value;

    if diff is not null then
      insert into audit_log (actor_email, action, entity_type, entity_id, changes)
      values (actor, 'update', tg_table_name, NEW.id, diff);
    end if;
    return NEW;
  elsif (tg_op = 'INSERT') then
    insert into audit_log (actor_email, action, entity_type, entity_id, changes)
    values (actor, 'insert', tg_table_name, NEW.id, to_jsonb(NEW));
    return NEW;
  elsif (tg_op = 'DELETE') then
    insert into audit_log (actor_email, action, entity_type, entity_id, changes)
    values (actor, 'delete', tg_table_name, OLD.id, to_jsonb(OLD));
    return OLD;
  end if;
  return null;
end;
$$;

create trigger appointments_audit
  after insert or update or delete on appointments
  for each row execute function log_audit_change();

create trigger professionals_audit
  after insert or update or delete on professionals
  for each row execute function log_audit_change();

-- ==========================================================
-- Notificações: avisa a profissional quando a cliente cancela, marca um
-- atendimento novo pelo site, ou pede a exclusão da conta
-- ==========================================================

-- Cliente cancelando o próprio atendimento (appointments_update_client_cancel
-- é a única política de update que uma cliente passa, então, se quem mudou
-- o status para cancelado não é uma profissional cadastrada, foi a cliente).
create or replace function notify_client_cancellation() returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  is_staff boolean;
begin
  if NEW.status = 'cancelado' and OLD.status <> 'cancelado' then
    select exists(select 1 from professionals where lower(email) = lower(auth.jwt() ->> 'email')) into is_staff;
    if not is_staff then
      insert into notifications (professional_id, type, message, appointment_id, client_id)
      values (
        NEW.professional_id,
        'cancelamento',
        NEW.client_name || ' cancelou o atendimento de ' || to_char(NEW.date, 'DD/MM/YYYY') || ' às ' || NEW.start_time || '.',
        NEW.id,
        NEW.client_id
      );
    end if;
  end if;
  return NEW;
end;
$$;

create trigger trg_notify_client_cancellation
  after update on appointments
  for each row execute function notify_client_cancellation();

-- Cliente marcando um atendimento novo pelo site (não conta quando quem
-- cria é a própria profissional/admin pelo painel).
create or replace function notify_new_client_booking() returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  is_staff boolean;
begin
  select exists(select 1 from professionals where lower(email) = lower(auth.jwt() ->> 'email')) into is_staff;
  if not is_staff then
    insert into notifications (professional_id, type, message, appointment_id, client_id)
    values (
      NEW.professional_id,
      'novo_agendamento',
      NEW.client_name || ' marcou um novo horário para ' || to_char(NEW.date, 'DD/MM/YYYY') || ' às ' || NEW.start_time || '.',
      NEW.id,
      NEW.client_id
    );
  end if;
  return NEW;
end;
$$;

create trigger trg_notify_new_client_booking
  after insert on appointments
  for each row execute function notify_new_client_booking();

-- Cliente solicitando a exclusão da própria conta (avisa todas as admins).
create or replace function notify_deletion_request() returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if NEW.deletion_requested_at is not null and OLD.deletion_requested_at is null then
    insert into notifications (professional_id, type, message, client_id)
    select p.id, 'exclusao_solicitada', NEW.name || ' solicitou a exclusão da conta.', NEW.id
    from professionals p
    where p.role = 'admin';
  end if;
  return NEW;
end;
$$;

create trigger trg_notify_deletion_request
  after update on clients
  for each row execute function notify_deletion_request();

-- ==========================================================
-- Função pública para calcular horários ocupados de uma profissional
-- (não expõe nome/telefone do cliente, só os horários)
-- ==========================================================

create or replace function get_booked_slots(p_date date, p_professional_id uuid)
returns table (start_time text, end_time text)
language sql
security definer
set search_path = public
as $$
  select start_time, end_time
  from appointments
  where date = p_date and status = 'confirmado' and professional_id = p_professional_id;
$$;

grant execute on function get_booked_slots(date, uuid) to anon, authenticated;

-- ==========================================================
-- Dados iniciais
-- ==========================================================

insert into professionals (email, name, role) values
  ('roselebarch@gmail.com', 'Rose Lebarch', 'admin'),
  ('bete@gmail.com', 'Bete', 'staff')
on conflict (email) do nothing;

insert into professional_hours (professional_id, business_hours)
select id, '{
    "0": {"open": false, "start": "09:00", "end": "18:00"},
    "1": {"open": false, "start": "09:00", "end": "19:00"},
    "2": {"open": true,  "start": "09:00", "end": "19:00"},
    "3": {"open": true,  "start": "09:00", "end": "19:00"},
    "4": {"open": true,  "start": "09:00", "end": "19:00"},
    "5": {"open": true,  "start": "09:00", "end": "19:00"},
    "6": {"open": true,  "start": "09:00", "end": "17:00"}
  }'::jsonb
from professionals
on conflict (professional_id) do nothing;

insert into services (id, professional_id, category_id, name, description, duration_min, price, active)
select
  'manicure-tradicional', id, 'maos', 'Manicure Tradicional', 'Cutilagem, lixamento e esmaltação tradicional.', 45, 35, true
from professionals where email = 'roselebarch@gmail.com'
union all
select 'esmaltacao-gel-maos', id, 'maos', 'Esmaltação em Gel', 'Esmaltação em gel de alta duração com acabamento espelhado.', 60, 50, true
from professionals where email = 'roselebarch@gmail.com'
union all
select 'alongamento-fibra', id, 'maos', 'Alongamento em Fibra de Vidro', 'Alongamento leve e resistente, acabamento natural.', 120, 120, true
from professionals where email = 'roselebarch@gmail.com'
union all
select 'alongamento-acrigel', id, 'maos', 'Alongamento em Acrigel', 'Alongamento em acrigel com alta durabilidade.', 150, 150, true
from professionals where email = 'roselebarch@gmail.com'
union all
select 'manutencao-alongamento', id, 'maos', 'Manutenção de Alongamento', 'Ajuste e reforço do alongamento já existente.', 90, 80, true
from professionals where email = 'roselebarch@gmail.com'
union all
select 'banho-de-gel', id, 'maos', 'Banho de Gel', 'Fortalecimento e brilho intenso para unhas naturais.', 60, 55, true
from professionals where email = 'roselebarch@gmail.com'
union all
select 'pedicure-tradicional', id, 'pes', 'Pedicure Tradicional', 'Cutilagem, lixamento e esmaltação tradicional dos pés.', 50, 40, true
from professionals where email = 'roselebarch@gmail.com'
union all
select 'spa-dos-pes', id, 'pes', 'Spa dos Pés', 'Esfoliação, hidratação profunda e massagem relaxante.', 70, 65, true
from professionals where email = 'roselebarch@gmail.com'
union all
select 'esmaltacao-gel-pes', id, 'pes', 'Esmaltação em Gel — Pés', 'Esmaltação em gel de alta duração para os pés.', 45, 45, true
from professionals where email = 'roselebarch@gmail.com'
union all
select 'nail-art-simples', id, 'nailart', 'Nail Art Simples', 'Adesivos, francesinha ou desenhos delicados (até 2 unhas).', 20, 15, true
from professionals where email = 'roselebarch@gmail.com'
union all
select 'nail-art-elaborada', id, 'nailart', 'Nail Art Elaborada', 'Desenhos autorais, pedrarias e efeitos 3D.', 45, 35, true
from professionals where email = 'roselebarch@gmail.com'
union all
select 'encapsulado', id, 'nailart', 'Encapsulado / Baby Boomer', 'Técnicas especiais de degradê e encapsulamento.', 40, 30, true
from professionals where email = 'roselebarch@gmail.com'
union all
select 'combo-maos-pes', id, 'combos', 'Manicure + Pedicure', 'Combo completo para mãos e pés no mesmo horário.', 90, 70, true
from professionals where email = 'roselebarch@gmail.com'
union all
select 'dia-de-noiva', id, 'combos', 'Dia de Noiva', 'Manicure + Pedicure + Nail Art especial para o grande dia.', 180, 180, true
from professionals where email = 'roselebarch@gmail.com'
union all
select 'remocao-alongamento', id, 'extras', 'Remoção de Alongamento', 'Remoção segura de alongamento anterior.', 30, 25, true
from professionals where email = 'roselebarch@gmail.com'
union all
select 'blindagem', id, 'extras', 'Blindagem de Unhas', 'Fortalecimento para unhas fracas e quebradiças.', 40, 35, true
from professionals where email = 'roselebarch@gmail.com'
on conflict (id) do nothing;
