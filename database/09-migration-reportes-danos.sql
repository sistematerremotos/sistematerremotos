-- ============================================================
-- SISMOPAZ — MIGRACIÓN: daños estructurados en reportes ciudadanos
-- Ejecutar de forma idempotente sobre una base de datos existente
-- ============================================================
ALTER TABLE reportes_ciudadanos
    ADD COLUMN IF NOT EXISTS danos VARCHAR(500);
