-- Sustituye el catálogo histórico por un conjunto académico pequeño y completo.
-- El CSV OSC se conserva como respaldo, pero ya no se importa automáticamente.
BEGIN;

UPDATE reportes_ciudadanos SET id_sismo = NULL
 WHERE id_sismo IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM fuentes_sismicas WHERE nombre='Simulación académica SismoPaz');
UPDATE alertas SET id_sismo = NULL
 WHERE id_sismo IS NOT NULL
   AND NOT EXISTS (SELECT 1 FROM fuentes_sismicas WHERE nombre='Simulación académica SismoPaz');
DELETE FROM posibles_duplicados_sismo
 WHERE NOT EXISTS (SELECT 1 FROM fuentes_sismicas WHERE nombre='Simulación académica SismoPaz');
DELETE FROM sismos
 WHERE NOT EXISTS (SELECT 1 FROM fuentes_sismicas WHERE nombre='Simulación académica SismoPaz');

SELECT setval(pg_get_serial_sequence('sismos', 'id_sismo'), COALESCE(MAX(id_sismo),1), COUNT(*)>0) FROM sismos;
SELECT setval(pg_get_serial_sequence('sismos_fuentes', 'id_sismo_fuente'), COALESCE(MAX(id_sismo_fuente),1), COUNT(*)>0) FROM sismos_fuentes;
SELECT setval(pg_get_serial_sequence('historial_estados_sismo', 'id_historial_estado'), COALESCE(MAX(id_historial_estado),1), COUNT(*)>0) FROM historial_estados_sismo;
SELECT setval(pg_get_serial_sequence('historial_cambios_sismo', 'id_cambio'), COALESCE(MAX(id_cambio),1), COUNT(*)>0) FROM historial_cambios_sismo;
SELECT setval(pg_get_serial_sequence('posibles_duplicados_sismo', 'id_duplicidad'), COALESCE(MAX(id_duplicidad),1), COUNT(*)>0) FROM posibles_duplicados_sismo;

INSERT INTO fuentes_sismicas (nombre, tipo, institucion, url, es_oficial, activa)
SELECT 'Simulación académica SismoPaz', 'Registro manual', 'Equipo SismoPaz', NULL, FALSE, TRUE
WHERE NOT EXISTS (SELECT 1 FROM fuentes_sismicas WHERE nombre='Simulación académica SismoPaz');
UPDATE fuentes_sismicas SET activa=TRUE WHERE nombre='Simulación académica SismoPaz';

DO $$
DECLARE
  r record;
  v_sismo integer;
  v_usuario integer;
  v_estado integer;
  v_fuente integer;
  v_tipo integer;
  v_municipio integer;
  v_macro integer;
BEGIN
  IF EXISTS (
    SELECT 1 FROM sismos_fuentes sf
    INNER JOIN fuentes_sismicas f ON f.id_fuente=sf.id_fuente
    WHERE f.nombre='Simulación académica SismoPaz'
  ) THEN
    RETURN;
  END IF;
  SELECT id_usuario INTO v_usuario FROM usuarios WHERE correo='sismologo@sismopaz.bo';
  SELECT id_estado_sismo INTO v_estado FROM estados_sismo WHERE nombre='Publicado';
  SELECT id_fuente INTO v_fuente FROM fuentes_sismicas WHERE nombre='Simulación académica SismoPaz';

  IF v_usuario IS NULL OR v_estado IS NULL OR v_fuente IS NULL THEN
    RAISE EXCEPTION 'Faltan catálogos o el usuario sismólogo para crear los eventos académicos';
  END IF;

  FOR r IN
    SELECT * FROM (VALUES
      ('SIM-LP-2026-001','2026-11-29 14:15:00+00'::timestamptz,3.20,'Ml',12.40,-16.495700,-68.133600,'Centro de La Paz, proximidades de Plaza Murillo','La Paz','Centro','Murillo'),
      ('SIM-LP-2026-002','2026-11-27 22:42:00+00'::timestamptz,3.80,'Mw',18.70,-16.538900,-68.086100,'Zona Sur de La Paz, sector Calacoto','La Paz','Sur','Murillo'),
      ('SIM-LP-2026-003','2026-11-24 11:08:00+00'::timestamptz,2.90,'Ml',9.30,-16.567100,-68.099800,'Sector de Mallasa, municipio de La Paz','La Paz','Mallasa','Murillo'),
      ('SIM-LP-2026-004','2026-11-20 17:36:00+00'::timestamptz,3.50,'Ml',15.20,-16.509800,-68.145400,'Cotahuma, sector Sopocachi','La Paz','Cotahuma','Murillo'),
      ('SIM-LP-2026-005','2026-11-16 05:21:00+00'::timestamptz,4.10,'Mw',28.60,-16.469500,-68.118700,'Ladera noreste, macrodistrito Periférica','La Paz','Periférica','Murillo'),
      ('SIM-EA-2026-001','2026-11-12 19:54:00+00'::timestamptz,3.70,'Ml',21.10,-16.504600,-68.163500,'Distrito central del municipio de El Alto','El Alto',NULL,'Murillo'),
      ('SIM-VI-2026-001','2026-11-08 08:12:00+00'::timestamptz,4.30,'Mw',34.80,-16.653200,-68.303500,'Área urbana del municipio de Viacha','Viacha',NULL,'Ingavi'),
      ('SIM-AC-2026-001','2026-11-03 16:47:00+00'::timestamptz,3.40,'Ml',13.90,-16.568400,-68.173200,'Sector urbano del municipio de Achocalla','Achocalla',NULL,'Murillo'),
      ('SIM-PA-2026-001','2026-10-28 09:25:00+00'::timestamptz,3.90,'Mw',26.50,-16.559300,-67.953600,'Proximidades del municipio de Palca','Palca',NULL,'Murillo'),
      ('SIM-ME-2026-001','2026-10-21 23:03:00+00'::timestamptz,3.10,'Ml',11.60,-16.668700,-68.020900,'Valle del municipio de Mecapaca','Mecapaca',NULL,'Murillo')
    ) AS datos(codigo,fecha_utc,magnitud,tipo,profundidad,latitud,longitud,referencia,municipio,macrodistrito,provincia)
  LOOP
    SELECT id_tipo_magnitud INTO v_tipo FROM tipos_magnitud WHERE codigo=r.tipo;
    SELECT id_municipio INTO v_municipio FROM municipios WHERE nombre=r.municipio AND departamento='La Paz';
    v_macro := NULL;
    IF r.macrodistrito IS NOT NULL THEN
      SELECT id_macrodistrito INTO v_macro FROM macrodistritos
       WHERE id_municipio=v_municipio AND nombre=r.macrodistrito;
    END IF;
    IF v_tipo IS NULL OR v_municipio IS NULL OR (r.macrodistrito IS NOT NULL AND v_macro IS NULL) THEN
      RAISE EXCEPTION 'Territorio o tipo inválido para %', r.codigo;
    END IF;

    INSERT INTO sismos (id_municipio,id_macrodistrito,id_tipo_magnitud,id_estado_sismo,
      id_usuario_registro,fecha_hora_utc,magnitud,profundidad_km,latitud,longitud,
      observacion_referencia,pais,departamento,provincia)
    VALUES (v_municipio,v_macro,v_tipo,v_estado,v_usuario,r.fecha_utc,r.magnitud,
      r.profundidad,r.latitud,r.longitud,r.referencia,'Bolivia','La Paz',r.provincia)
    RETURNING id_sismo INTO v_sismo;

    INSERT INTO sismos_fuentes (id_sismo,id_fuente,identificador_externo,fecha_consulta,es_fuente_principal)
    VALUES (v_sismo,v_fuente,r.codigo,NOW(),TRUE);
    INSERT INTO historial_estados_sismo (id_sismo,id_estado_sismo,id_usuario,observacion)
    VALUES (v_sismo,v_estado,v_usuario,'Evento académico creado con el formato completo del registro manual');
  END LOOP;
END $$;

COMMIT;
