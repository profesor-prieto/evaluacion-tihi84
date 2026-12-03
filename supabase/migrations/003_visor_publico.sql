-- =====================================================================
-- 003 · Visor público del cronómetro (sin ingreso).
-- Expone SOLO lo necesario para mostrar el tiempo: nombre del proyecto,
-- estado y datos del cronómetro. No expone evaluaciones, estudiantes ni docentes.
--   p_session = id de la sesión  → esa sesión
--   p_session = null             → la presentación activa (cronómetro corriendo,
--                                  o la última iniciada que no esté finalizada)
-- Idempotente: se puede ejecutar más de una vez.
-- =====================================================================
create or replace function public_timer(p_session uuid default null)
returns table (
  id                   uuid,
  project_name         text,
  status               session_status,
  timer_running        boolean,
  timer_started_at     timestamptz,
  timer_accumulated_ms bigint,
  server_now           timestamptz
)
language sql stable security definer set search_path = public as $$
  select s.id, s.project_name, s.status, s.timer_running, s.timer_started_at,
         s.timer_accumulated_ms, now()
  from sessions s
  where (p_session is not null and s.id = p_session)
     or (p_session is null and s.status <> 'finalizada'
         and (s.timer_running or s.timer_accumulated_ms > 0))
  order by s.timer_running desc, coalesce(s.timer_started_at, s.presented_at) desc
  limit 1
$$;

grant execute on function public_timer(uuid) to anon, authenticated;
