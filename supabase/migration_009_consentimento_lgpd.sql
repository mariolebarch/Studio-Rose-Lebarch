-- Registra qual versão da Política de Privacidade/Termos de Uso a
-- cliente aceitou e quando, para fins de conformidade com a LGPD.
alter table clients add column if not exists privacy_version_accepted text;
alter table clients add column if not exists privacy_accepted_at timestamptz;
