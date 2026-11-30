-- Migración idempotente para informes y documentos estadísticos.
CREATE TABLE IF NOT EXISTS informes (
    id_informe                SERIAL PRIMARY KEY,
    id_usuario_responsable    INT NOT NULL REFERENCES usuarios(id_usuario),
    tipo_informe              VARCHAR(20) NOT NULL CHECK (tipo_informe IN ('TECNICO', 'ADMINISTRATIVO')),
    tipo_estadistica          VARCHAR(20) NOT NULL CHECK (tipo_estadistica IN ('ACTIVIDAD', 'PROFUNDIDAD', 'MACRODISTRITO', 'PARTICIPACION', 'GENERAL')),
    titulo                    VARCHAR(200) NOT NULL,
    periodo_inicio            DATE NOT NULL,
    periodo_fin               DATE NOT NULL,
    id_municipio              INT REFERENCES municipios(id_municipio),
    id_macrodistrito          INT REFERENCES macrodistritos(id_macrodistrito),
    magnitud_min              DECIMAL(4,2),
    magnitud_max              DECIMAL(4,2),
    clasificacion_profundidad VARCHAR(20),
    observaciones             TEXT,
    conclusiones_tecnicas     TEXT,
    recomendaciones           TEXT,
    fecha_generacion          TIMESTAMP NOT NULL DEFAULT NOW(),
    CHECK (periodo_fin >= periodo_inicio)
);

CREATE TABLE IF NOT EXISTS informes_documentos (
    id_documento         SERIAL PRIMARY KEY,
    id_informe           INT NOT NULL REFERENCES informes(id_informe) ON DELETE CASCADE,
    id_usuario_generador INT NOT NULL REFERENCES usuarios(id_usuario),
    formato              VARCHAR(10) NOT NULL CHECK (formato IN ('PDF', 'CSV', 'XLSX')),
    nombre_archivo       VARCHAR(255) NOT NULL,
    ruta_almacenamiento  VARCHAR(500) NOT NULL,
    tamano_bytes         BIGINT NOT NULL,
    fecha_generacion     TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_informes_responsable
    ON informes(id_usuario_responsable);
CREATE INDEX IF NOT EXISTS idx_informes_fecha
    ON informes(fecha_generacion DESC);
