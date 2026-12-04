-- =====================================================================
-- 005 · Duración de cada sesión de evaluación (bloque horario).
-- La usa la comisión para saber cuántos minutos quedan, a partir de la
-- fecha y hora programadas de la sesión. Editable solo por el administrador.
-- Idempotente: se puede ejecutar más de una vez.
-- =====================================================================
create table if not exists app_settings (
  id               int primary key default 1 check (id = 1),
  session_minutes  int not null default 45 check (session_minutes between 5 and 480)
);
insert into app_settings (id) values (1) on conflict (id) do nothing;

grant select, update on app_settings to authenticated;
alter table app_settings enable row level security;

drop policy if exists app_settings_select on app_settings;
create policy app_settings_select on app_settings for select to authenticated
  using (current_teacher_id() is not null);
drop policy if exists app_settings_update on app_settings;
create policy app_settings_update on app_settings for update to authenticated
  using (is_admin()) with check (is_admin());
