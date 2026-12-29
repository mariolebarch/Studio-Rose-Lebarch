-- Aba de notificações para as profissionais: avisa quando uma cliente
-- cancela um atendimento, quando marca um atendimento novo pelo site
-- (que, na prática, é como ela "troca de horário" hoje — cancela o
-- antigo e marca outro, já que ainda não existe edição de horário
-- pela própria cliente) e quando solicita a exclusão da conta.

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

alter table notifications enable row level security;

create index if not exists notifications_professional_created_idx
  on notifications (professional_id, created_at desc);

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

drop trigger if exists trg_notify_client_cancellation on appointments;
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

drop trigger if exists trg_notify_new_client_booking on appointments;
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

drop trigger if exists trg_notify_deletion_request on clients;
create trigger trg_notify_deletion_request
  after update on clients
  for each row execute function notify_deletion_request();
