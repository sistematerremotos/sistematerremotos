-- SismoPaz — Prevención comunitaria integrada
-- Esquema independiente para no reemplazar guías, alertas ni puntos de evacuación.
CREATE SCHEMA IF NOT EXISTS prevencion_comunidad;

CREATE OR REPLACE VIEW prevencion_comunidad.zones AS
SELECT id_macrodistrito AS id, nombre AS name
FROM public.macrodistritos;

CREATE OR REPLACE VIEW prevencion_comunidad.users AS
SELECT id_usuario AS id,
       trim(concat_ws(' ', nombre, apellidos)) AS name,
       correo AS email
FROM public.usuarios;

CREATE TABLE IF NOT EXISTS prevencion_comunidad.checklist_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title VARCHAR(160) NOT NULL,
  description VARCHAR(500) NOT NULL,
  category VARCHAR(20) NOT NULL CHECK (category IN ('Hogar','Familia','Mochila')),
  sort_order INT NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS prevencion_comunidad.checklist_progress (
  user_id INT NOT NULL REFERENCES public.usuarios(id_usuario) ON DELETE CASCADE,
  item_id UUID NOT NULL REFERENCES prevencion_comunidad.checklist_items(id) ON DELETE CASCADE,
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (user_id, item_id)
);

CREATE TABLE IF NOT EXISTS prevencion_comunidad.topics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id INT NOT NULL REFERENCES public.usuarios(id_usuario),
  zone_id INT NOT NULL REFERENCES public.macrodistritos(id_macrodistrito),
  title VARCHAR(160) NOT NULL,
  body TEXT NOT NULL,
  category VARCHAR(20) NOT NULL CHECK (category IN ('Dudas','Propuestas','Experiencias')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS prevencion_comunidad.comments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  topic_id UUID NOT NULL REFERENCES prevencion_comunidad.topics(id) ON DELETE CASCADE,
  author_id INT NOT NULL REFERENCES public.usuarios(id_usuario),
  body TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS prevencion_comunidad.activities (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  author_id INT NOT NULL REFERENCES public.usuarios(id_usuario),
  zone_id INT NOT NULL REFERENCES public.macrodistritos(id_macrodistrito),
  title VARCHAR(160) NOT NULL,
  description TEXT NOT NULL,
  location VARCHAR(255) NOT NULL,
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  type VARCHAR(20) NOT NULL CHECK (type IN ('TALLER','SIMULACRO','VOLUNTARIADO')),
  capacity INT NOT NULL CHECK (capacity > 0),
  status VARCHAR(20) NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN','CLOSED','CANCELLED')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (ends_at > starts_at)
);

CREATE TABLE IF NOT EXISTS prevencion_comunidad.registrations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  activity_id UUID NOT NULL REFERENCES prevencion_comunidad.activities(id) ON DELETE CASCADE,
  user_id INT NOT NULL REFERENCES public.usuarios(id_usuario) ON DELETE CASCADE,
  status VARCHAR(20) NOT NULL DEFAULT 'REGISTERED' CHECK (status IN ('REGISTERED','CANCELLED','ATTENDED')),
  registered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (activity_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_pc_topics_zone_date ON prevencion_comunidad.topics(zone_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_pc_comments_topic_date ON prevencion_comunidad.comments(topic_id, created_at);
CREATE INDEX IF NOT EXISTS idx_pc_activities_zone_start ON prevencion_comunidad.activities(zone_id, starts_at);
CREATE INDEX IF NOT EXISTS idx_pc_registrations_user ON prevencion_comunidad.registrations(user_id, registered_at DESC);

INSERT INTO prevencion_comunidad.checklist_items (id,title,description,category,sort_order) VALUES
('10000000-0000-4000-8000-000000000001','Conversar sobre nuestro plan familiar','Reunir a las personas con quienes vivo y acordar cómo organizarnos.','Familia',1),
('10000000-0000-4000-8000-000000000002','Actualizar mis contactos de emergencia','Guardar y revisar los contactos que acordamos utilizar en familia.','Familia',2),
('10000000-0000-4000-8000-000000000003','Acordar un punto de encuentro','Registrar el lugar elegido y compartirlo con mi familia.','Familia',3),
('10000000-0000-4000-8000-000000000004','Revisar la preparación de mi hogar','Identificar con mi familia qué aspectos de la casa debemos revisar.','Hogar',4),
('10000000-0000-4000-8000-000000000005','Organizar nuestros documentos importantes','Revisar que la información necesaria esté actualizada y accesible.','Hogar',5),
('10000000-0000-4000-8000-000000000006','Conversar sobre necesidades de apoyo','Acordar quién acompañará a las personas que necesiten ayuda adicional.','Hogar',6),
('10000000-0000-4000-8000-000000000007','Revisar mis suministros de emergencia','Consultar la guía local y anotar lo que nos falta.','Mochila',7),
('10000000-0000-4000-8000-000000000008','Revisar el estado de los suministros','Comprobar fechas y funcionamiento de los elementos de mi lista.','Mochila',8),
('10000000-0000-4000-8000-000000000009','Compartir nuestra lista de pendientes','Dejar la lista al alcance de mi familia para mantenerla al día.','Mochila',9)
ON CONFLICT (id) DO NOTHING;

INSERT INTO prevencion_comunidad.activities
  (author_id,zone_id,title,description,location,starts_at,ends_at,type,capacity,status)
SELECT u.id_usuario,m.id_macrodistrito,v.title,v.description,v.location,
       NOW()+v.start_offset,NOW()+v.end_offset,v.type,v.capacity,'OPEN'
FROM (VALUES
  ('Nuestro plan empieza en familia','Encuentro participativo para organizar contactos, acuerdos y pendientes de preparación.','Casa comunal de San Miguel · La Paz',interval '4 days',interval '4 days 2 hours','TALLER',25,'Sur'),
  ('Brigada vecinal de preparación','Organización de materiales y acompañamiento de una jornada informativa barrial.','Centro vecinal de Sopocachi · La Paz',interval '7 days',interval '7 days 2 hours','VOLUNTARIADO',15,'Cotahuma'),
  ('Practiquemos juntos en comunidad','Jornada de práctica coordinada para revisar acuerdos y participación familiar.','Salón vecinal del Centro · La Paz',interval '10 days',interval '10 days 2 hours','SIMULACRO',30,'Centro')
) AS v(title,description,location,start_offset,end_offset,type,capacity,zone)
JOIN public.usuarios u ON u.correo='admin@sismopaz.bo'
JOIN public.macrodistritos m ON m.nombre=v.zone
WHERE NOT EXISTS (SELECT 1 FROM prevencion_comunidad.activities a WHERE a.title=v.title);

INSERT INTO prevencion_comunidad.topics (author_id,zone_id,title,body,category)
SELECT u.id_usuario,m.id_macrodistrito,v.title,v.body,v.category
FROM (VALUES
  ('¿Organizamos un taller para nuestras familias?','Varias familias queremos preparar un plan y coordinar una actividad comunitaria.','Propuestas','Sur'),
  ('¿Cómo mantienen actualizado su plan familiar?','Estamos completando el checklist en casa y queremos conocer cómo se organizan otras familias.','Dudas','Centro')
) AS v(title,body,category,zone)
JOIN public.usuarios u ON u.correo='ciudadano@sismopaz.bo'
JOIN public.macrodistritos m ON m.nombre=v.zone
WHERE NOT EXISTS (SELECT 1 FROM prevencion_comunidad.topics t WHERE t.title=v.title);
