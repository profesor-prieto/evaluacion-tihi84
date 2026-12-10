-- =====================================================================
-- 007 · El administrador puede limpiar las valoraciones de otro evaluador.
-- No permite editarlas en su nombre: solo borrarlas para que el docente
-- vuelva a evaluar. También reabre su «Finalizar» del instrumento afectado.
-- Solo con la sesión NO finalizada.
--   p_student    null → todos los integrantes
--   p_instrument null → ES4 y ES3
-- Devuelve la cantidad de valoraciones borradas.
-- Idempotente: se puede ejecutar más de una vez.
-- =====================================================================
create or replace function admin_clear_evaluations(
  p_evaluator  uuid,
  p_student    uuid default null,
  p_instrument text default null
) returns int
language plpgsql security definer set search_path = public as $$
declare
  v_session uuid;
  n int;
begin
  if not is_admin() then
    raise exception 'Solo el administrador puede limpiar valoraciones de otro docente';
  end if;
  if p_instrument is not null and p_instrument not in ('ES4', 'ES3') then
    raise exception 'Instrumento inválido';
  end if;
  select session_id into v_session from session_evaluators where id = p_evaluator;
  if v_session is null then
    raise exception 'Evaluador no encontrado';
  end if;
  if exists (select 1 from sessions where id = v_session and status = 'finalizada') then
    raise exception 'La sesión está finalizada: reábrala antes de limpiar valoraciones';
  end if;

  delete from evaluations e
  using rubric_items i, rubric_criteria c
  where e.evaluator_id = p_evaluator
    and (p_student is null or e.student_id = p_student)
    and i.id = e.item_id and c.id = i.criterion_id
    and (p_instrument is null or c.instrument_code = p_instrument);
  get diagnostics n = row_count;

  update session_evaluators set
    completed_es4 = case when p_instrument is null or p_instrument = 'ES4' then false else completed_es4 end,
    completed_es3 = case when p_instrument is null or p_instrument = 'ES3' then false else completed_es3 end
  where id = p_evaluator;

  return n;
end $$;

revoke all on function admin_clear_evaluations(uuid, uuid, text) from public, anon;
grant execute on function admin_clear_evaluations(uuid, uuid, text) to authenticated;
