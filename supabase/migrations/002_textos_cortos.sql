-- =====================================================================
-- 002 · Textos breves para criterios e indicadores (rúbrica más compacta).
-- El texto oficial completo se mantiene en "description".
-- Idempotente: se puede ejecutar más de una vez.
-- =====================================================================
alter table rubric_criteria add column if not exists short_description text;
alter table rubric_items    add column if not exists short_description text;

update rubric_criteria c set short_description = v.t
from (values
  ('ES4', '3.1.3', 'Argumenta decisiones técnicas y de gestión'),
  ('ES4', '3.1.4', 'Retroalimenta el desempeño grupal e individual'),
  ('ES3', '3.1.1', 'Plataformas de soporte e implementación'),
  ('ES3', '3.1.2', 'Funcionalidad y sustentabilidad de la solución')
) as v(ins, code, t)
where c.instrument_code = v.ins and c.code = v.code;

update rubric_items i set short_description = v.t
from rubric_criteria c, (values
  ('ES4', 1, 'Detección del problema, afectados e interesados'),
  ('ES4', 2, 'Alcance y restricciones de la solución'),
  ('ES4', 3, 'Procesos de negocio (BPMN, CANVAS o Cadena de Valor)'),
  ('ES4', 4, 'Objetivos general y específicos resuelven la problemática'),
  ('ES4', 5, 'Arquitectura, infraestructura y metodología de desarrollo'),
  ('ES4', 6, 'Factibilidad técnica, económica, legal, ambiental e implementativa'),
  ('ES4', 7, 'Conclusión sobre el valor al negocio'),
  ('ES4', 8, 'Respuestas a la audiencia con lenguaje técnico y formal'),
  ('ES3', 1, 'Plataformas adecuadas a las necesidades del negocio'),
  ('ES3', 2, 'Herramientas tecnológicas que se complementan'),
  ('ES3', 3, 'Procesos de negocio con solución sustentable'),
  ('ES3', 4, 'Innovación frente a soluciones existentes'),
  ('ES3', 5, 'Buenas prácticas, normas, estándares y evaluaciones'),
  ('ES3', 6, 'Estabilidad, rendimiento y buen diseño')
) as v(ins, num, t)
where c.id = i.criterion_id and c.instrument_code = v.ins and i.number = v.num;
