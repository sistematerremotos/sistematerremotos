-- CU-03 Sprint 3. Ejecutar una sola vez después de 02-schema.sql y 03-seed-data.sql.
-- Compatible con una instalación existente; no borra datos.
BEGIN;
ALTER TABLE reportes_ciudadanos ALTER COLUMN id_macrodistrito DROP NOT NULL;
ALTER TABLE sismos ALTER COLUMN profundidad_km DROP NOT NULL;

-- Credenciales sencillas de las cuentas de demostración solicitadas.
UPDATE usuarios SET password_hash=CASE correo
  WHEN 'admin@sismopaz.bo' THEN '$2b$12$FutA3t3nosixp72mgQMtFe8/KmfELWR7PSHzP5rugy1yEXk5OcEdK'
  WHEN 'sismologo@sismopaz.bo' THEN '$2b$12$7NyJru8Y9eFnPubdPEDTn.LvIpJrfH.Hu1v4ClxIQNBeUR2FpWhYO'
  WHEN 'ciudadano@sismopaz.bo' THEN '$2b$12$r.eps6bFDDQCHmJE0H58nOLl9ESD/87PR4Ya9ISbCykSCZHYqqgV2'
END
WHERE (correo='admin@sismopaz.bo' AND password_hash='$2b$12$Usa5JONU2YAOFD.uAhWwNu8MkPVezVlN7u4C1xrPNyj9dP8FfiM3C')
   OR (correo='sismologo@sismopaz.bo' AND password_hash='$2b$12$auDoJPKCDbNMYpT2HPgx7OB5SxNuizrGROej1Fvw7/4Fijnq7EdPu')
   OR (correo='ciudadano@sismopaz.bo' AND password_hash='$2b$12$k4w34sXexE7Le5Wm.c0qWOw9FLhb.1wR6gVEyqRB3rs8LLkmwxOli');

WITH duplicadas AS (
  SELECT id_notificacion, ROW_NUMBER() OVER (PARTITION BY id_alerta,id_usuario ORDER BY fecha_envio,id_notificacion) AS n
  FROM notificaciones WHERE id_alerta IS NOT NULL
)
DELETE FROM notificaciones n USING duplicadas d WHERE n.id_notificacion=d.id_notificacion AND d.n>1;

CREATE UNIQUE INDEX IF NOT EXISTS uq_notificaciones_alerta_usuario
  ON notificaciones (id_alerta, id_usuario) WHERE id_alerta IS NOT NULL;
CREATE INDEX IF NOT EXISTS ix_sismos_historial_publico ON sismos (fecha_hora_utc DESC, magnitud);
CREATE INDEX IF NOT EXISTS ix_sismos_fuentes_externo ON sismos_fuentes (identificador_externo);
CREATE INDEX IF NOT EXISTS ix_notificaciones_usuario_fecha ON notificaciones (id_usuario, fecha_envio DESC);
CREATE INDEX IF NOT EXISTS ix_reportes_usuario_fecha ON reportes_ciudadanos (id_usuario, fecha_reporte DESC);

INSERT INTO roles (nombre, descripcion)
VALUES ('Operador de eventos sísmicos', 'Registra eventos y alertas para difusión territorial')
ON CONFLICT (nombre) DO NOTHING;
INSERT INTO usuarios (nombre, apellidos, correo, ci, password_hash, telefono, estado, fecha_creacion)
VALUES ('Operador', 'SismoPaz', 'operador@sismopaz.bo', '1000004',
        '$2b$12$79C6my12nkj67BgyZmNXA.nh.KLmAMDoihv2R7JkmxTPcF6FpI7Hy', '22110004', TRUE, CURRENT_DATE)
ON CONFLICT (correo) DO NOTHING;
INSERT INTO usuarios_roles (id_usuario, id_rol)
SELECT u.id_usuario, r.id_rol FROM usuarios u CROSS JOIN roles r
WHERE u.correo='operador@sismopaz.bo' AND r.nombre='Operador de eventos sísmicos'
ON CONFLICT DO NOTHING;

INSERT INTO fases_prevencion (nombre, orden)
SELECT v.nombre, v.orden FROM (VALUES ('Antes',1),('Durante',2),('Después',3)) v(nombre,orden)
WHERE NOT EXISTS (SELECT 1 FROM fases_prevencion f WHERE lower(f.nombre)=lower(v.nombre));
INSERT INTO estados_reporte_ciudadano (nombre, descripcion)
SELECT v.nombre, v.descripcion FROM (VALUES
  ('Pendiente','Reporte recibido y en espera de revisión'),('Validado','Reporte revisado por personal sismológico'),
  ('Rechazado','Reporte descartado por inconsistencias')
) v(nombre,descripcion)
WHERE NOT EXISTS (SELECT 1 FROM estados_reporte_ciudadano e WHERE e.nombre=v.nombre);

INSERT INTO guias_prevencion (id_fase,id_usuario_autor,titulo,contenido,activa)
SELECT f.id_fase,u.id_usuario,g.titulo,g.contenido,TRUE
FROM (VALUES
 ('Antes','Prepara tu hogar','Fija muebles altos, identifica zonas seguras y acuerda un punto de encuentro familiar. Mantén agua, radio, linterna, botiquín y documentos en una mochila accesible.'),
 ('Antes','Plan familiar de emergencia','Practica cómo cortar gas y electricidad. Aprende rutas de salida y verifica periódicamente los suministros de emergencia.'),
 ('Durante','Agáchate, cúbrete y sujétate','Aléjate de ventanas. Cúbrete bajo una mesa resistente y protege cabeza y cuello hasta que termine el movimiento. No uses ascensores.'),
 ('Durante','Si estás en la calle','Aléjate de fachadas, postes, cables y cornisas. Busca un espacio abierto y permanece allí hasta que cese el movimiento.'),
 ('Después','Verifica antes de evacuar','Comprueba si hay personas heridas y daños. Evacúa por escaleras si el edificio presenta riesgos. No reingreses a estructuras dañadas.'),
 ('Después','Prepárate para réplicas','Mantente informado por canales oficiales, evita zonas afectadas y reporta daños o percepción solo cuando estés en un lugar seguro.')
) g(fase,titulo,contenido)
JOIN fases_prevencion f ON lower(f.nombre)=lower(g.fase) JOIN usuarios u ON u.correo='admin@sismopaz.bo'
WHERE NOT EXISTS (SELECT 1 FROM guias_prevencion x WHERE x.titulo=g.titulo);

COMMIT;
