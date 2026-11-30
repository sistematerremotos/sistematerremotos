-- ============================================================
-- SISMOPAZ — MIGRACIÓN: tokens de recuperación de contraseña
-- Ejecutar de forma idempotente sobre una base de datos existente
-- ============================================================
ALTER TABLE usuarios
    ADD COLUMN IF NOT EXISTS token_recuperacion VARCHAR(255),
    ADD COLUMN IF NOT EXISTS token_recuperacion_expira TIMESTAMP;
