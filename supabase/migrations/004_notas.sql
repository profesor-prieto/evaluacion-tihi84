-- =====================================================================
-- 004 · Registro del curso (RUT) y notas del Proyecto de Título.
--   course_students   estudiantes del curso (RUT, nombre); los ve cualquier docente
--                     identificado (para armar sesiones)
--   student_grades    notas ES1 y ES2 (1.0 a 7.0): solo administrador o docente guía
--   grade_components  ponderación de ES1..ES4 (editable por el administrador)
--   grade_settings    escala de notas (exigencia 60 %, 1.0 – 4.0 – 7.0)
-- students.course_student_id vincula al integrante de una sesión con el curso.
-- Idempotente: se puede ejecutar más de una vez.
-- =====================================================================

create table if not exists course_students (
  id          uuid primary key default gen_random_uuid(),
  rut         text not null unique,          -- normalizado: 12345678-K
  full_name   text not null,
  created_at  timestamptz not null default now()
);

create table if not exists student_grades (
  course_student_id uuid primary key references course_students (id) on delete cascade,
  es1         numeric(2,1) check (es1 between 1.0 and 7.0),
  es2         numeric(2,1) check (es2 between 1.0 and 7.0),
  updated_at  timestamptz not null default now()
);

create table if not exists grade_components (
  code    text primary key check (code in ('ES1', 'ES2', 'ES3', 'ES4')),
  name    text not null,
  weight  numeric(5,2) not null check (weight >= 0 and weight <= 100),
  sort    int not null
);

create table if not exists grade_settings (
  id            int primary key default 1 check (id = 1),
  exigencia     numeric(5,2) not null default 60 check (exigencia > 0 and exigencia < 100),
  min_grade     numeric(2,1) not null default 1.0,
  pass_grade    numeric(2,1) not null default 4.0,
  max_grade     numeric(2,1) not null default 7.0
);

alter table students add column if not exists course_student_id uuid references course_students (id) on delete set null;
create unique index if not exists uq_students_session_course on students (session_id, course_student_id);
create index if not exists idx_students_course on students (course_student_id);

insert into grade_components (code, name, weight, sort) values
  ('ES1', 'Evaluación Sumativa 1', 15, 1),
  ('ES2', 'Evaluación Sumativa 2', 25, 2),
  ('ES3', 'Demostración de la Implementación', 25, 3),
  ('ES4', 'Defensa del Proyecto', 35, 4)
on conflict (code) do nothing;
insert into grade_settings (id) values (1) on conflict (id) do nothing;

-- Docente guía (o admin) de alguna sesión en la que participa el estudiante.
create or replace function is_guide_of_course_student(p_cs uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select is_admin() or exists (
    select 1 from students st
    where st.course_student_id = p_cs and is_session_guide(st.session_id)
  )
$$;
grant execute on function is_guide_of_course_student(uuid) to authenticated;

-- Privilegios (el acceso fila a fila lo limitan las políticas)
grant select, insert, update, delete on course_students, student_grades to authenticated;
grant select, update on grade_components, grade_settings to authenticated;

alter table course_students  enable row level security;
alter table student_grades   enable row level security;
alter table grade_components enable row level security;
alter table grade_settings   enable row level security;

drop policy if exists course_students_select on course_students;
create policy course_students_select on course_students for select to authenticated
  using (current_teacher_id() is not null);
drop policy if exists course_students_insert on course_students;
create policy course_students_insert on course_students for insert to authenticated
  with check (current_teacher_id() is not null);
drop policy if exists course_students_update on course_students;
create policy course_students_update on course_students for update to authenticated
  using (is_admin()) with check (is_admin());
drop policy if exists course_students_delete on course_students;
create policy course_students_delete on course_students for delete to authenticated
  using (is_admin());

drop policy if exists student_grades_all on student_grades;
create policy student_grades_all on student_grades for all to authenticated
  using (is_guide_of_course_student(course_student_id))
  with check (is_guide_of_course_student(course_student_id));

drop policy if exists grade_components_select on grade_components;
create policy grade_components_select on grade_components for select to authenticated using (true);
drop policy if exists grade_components_update on grade_components;
create policy grade_components_update on grade_components for update to authenticated
  using (is_admin()) with check (is_admin());

drop policy if exists grade_settings_select on grade_settings;
create policy grade_settings_select on grade_settings for select to authenticated using (true);
drop policy if exists grade_settings_update on grade_settings;
create policy grade_settings_update on grade_settings for update to authenticated
  using (is_admin()) with check (is_admin());
