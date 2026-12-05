-- =====================================================================
-- 006 · Endurecimiento de seguridad.
--  1. Solo el administrador crea sesiones.
--  2. Solo el administrador vincula integrantes con el registro del curso
--     (students.course_student_id). Ese vínculo es el que da acceso a las
--     notas ES1/ES2; sin esta regla, cualquier docente podía crear una sesión,
--     agregar a cualquier estudiante del curso y así ver o cambiar sus notas.
--  3. El ingreso por RUT vence a las 12 horas (equipos compartidos, salas).
-- Idempotente: se puede ejecutar más de una vez.
-- =====================================================================

-- 1. Crear sesiones: solo administrador
drop policy if exists sessions_insert on sessions;
create policy sessions_insert on sessions for insert to authenticated
  with check (is_admin() and created_by = current_teacher_id());

-- 2. Vincular / cambiar el vínculo con el registro del curso: solo administrador
create or replace function guard_student_course_link() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.course_student_id is not null
     and (tg_op = 'INSERT' or new.course_student_id is distinct from old.course_student_id)
     and auth.uid() is not null   -- solo usuarios de la app; el SQL Editor queda libre
     and not is_admin() then
    raise exception 'Solo el administrador puede asignar estudiantes del curso a una sesión';
  end if;
  return new;
end $$;

drop trigger if exists trg_guard_student_course_link on students;
create trigger trg_guard_student_course_link
  before insert or update of course_student_id on students
  for each row execute function guard_student_course_link();

-- 3. Vencimiento del ingreso por RUT (12 horas)
create or replace function current_teacher_id() returns uuid
language sql stable security definer set search_path = public as $$
  select teacher_id from teacher_logins
  where auth_uid = auth.uid() and created_at > now() - interval '12 hours'
$$;

drop policy if exists teacher_logins_select on teacher_logins;
create policy teacher_logins_select on teacher_logins for select to authenticated
  using (auth_uid = auth.uid() and created_at > now() - interval '12 hours');

-- Limpieza de ingresos vencidos (se ejecuta en cada nuevo ingreso)
create or replace function login_with_rut(p_rut text)
returns teachers
language plpgsql security definer set search_path = public as $$
declare
  t teachers;
begin
  if auth.uid() is null then
    raise exception 'Sesión de autenticación no iniciada';
  end if;
  if not is_valid_rut(p_rut) then
    raise exception 'RUT inválido';
  end if;
  select * into t from teachers where rut = normalize_rut(p_rut);
  if not found then
    raise exception 'RUT no registrado como docente';
  end if;
  delete from teacher_logins where created_at < now() - interval '12 hours';
  insert into teacher_logins (auth_uid, teacher_id) values (auth.uid(), t.id)
  on conflict (auth_uid) do update set teacher_id = excluded.teacher_id, created_at = now();
  return t;
end $$;
