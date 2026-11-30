-- Clasificación territorial conservadora del catálogo histórico.
-- No asigna municipios ni macrodistritos por proximidad sin límites oficiales.
ALTER TABLE sismos ADD COLUMN IF NOT EXISTS pais VARCHAR(100) NOT NULL DEFAULT 'Bolivia';
ALTER TABLE sismos ADD COLUMN IF NOT EXISTS departamento VARCHAR(100);
ALTER TABLE sismos ADD COLUMN IF NOT EXISTS provincia VARCHAR(150);

UPDATE sismos
SET pais = CASE
    WHEN COALESCE(observacion_referencia, '') ~* '(argentina|perú|peru|tacna|brasil|brazil|chile|china|paraguay)' THEN 'Internacional'
    WHEN latitud BETWEEN -22.90 AND -9.60
     AND longitud BETWEEN -69.70 AND -57.40 THEN 'Bolivia'
    ELSE 'Internacional'
END;

UPDATE sismos
SET provincia = NULLIF(BTRIM((regexp_match(observacion_referencia, '^\s*Prov\.\s*([^,]+)', 'i'))[1]), ''),
    departamento = CASE
      WHEN observacion_referencia ~ ',' THEN BTRIM(regexp_replace(observacion_referencia, '^.*,', ''))
      ELSE departamento
    END
WHERE pais = 'Bolivia';

UPDATE sismos
SET departamento = NULLIF(BTRIM(regexp_replace(departamento, '[.]$', '')), '')
WHERE pais = 'Bolivia' AND departamento IS NOT NULL;

UPDATE sismos SET departamento = CASE
    WHEN departamento ~* 'potos' THEN 'Potosí'
    WHEN departamento ~* '^la paz$' THEN 'La Paz'
    WHEN departamento ~* '^oruro$' THEN 'Oruro'
    WHEN departamento ~* '^cochabamba$' THEN 'Cochabamba'
    WHEN departamento ~* '^santa cruz' THEN 'Santa Cruz'
    WHEN departamento ~* '^chuquisaca$' THEN 'Chuquisaca'
    WHEN departamento ~* '^tarija$' THEN 'Tarija'
    WHEN departamento ~* '^beni$' THEN 'Beni'
    WHEN departamento ~* '^pando$' THEN 'Pando'
    ELSE departamento
END
WHERE pais = 'Bolivia' AND departamento IS NOT NULL;

UPDATE sismos s
SET pais = 'Bolivia', departamento = m.departamento
FROM municipios m
WHERE s.id_municipio = m.id_municipio;

CREATE INDEX IF NOT EXISTS idx_sismos_pais_publico ON sismos(pais, fecha_hora_utc DESC);
CREATE INDEX IF NOT EXISTS idx_sismos_departamento ON sismos(departamento);
CREATE INDEX IF NOT EXISTS idx_sismos_provincia ON sismos(provincia);
