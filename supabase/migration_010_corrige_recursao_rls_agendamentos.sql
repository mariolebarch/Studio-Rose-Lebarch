-- Corrige "infinite recursion detected in policy for relation
-- 'appointments'" ao editar um agendamento pelo painel.
--
-- A política "appointments_update_client_cancel" comparava os valores
-- novos com os valores antigos usando subconsultas que liam a própria
-- tabela "appointments" (sujeitas à mesma RLS), o que podia levar o
-- Postgres a reavaliar a política dentro dela mesma. A correção: mover
-- essa leitura para dentro de uma função "security definer", que lê a
-- linha antiga sem passar pela RLS de novo (padrão recomendado pelo
-- Postgres/Supabase para evitar esse tipo de recursão).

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

drop policy if exists "appointments_update_client_cancel" on appointments;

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
