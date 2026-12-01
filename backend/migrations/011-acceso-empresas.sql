-- Acceso de empresas: link de acceso por empresa, consentimiento para compartir con la organización
-- y tipo de mail para enviar el acceso
ALTER TABLE empresas
  ADD COLUMN token_acceso VARCHAR(64) DEFAULT NULL AFTER pendiente_revision,
  ADD UNIQUE KEY token_acceso (token_acceso);

ALTER TABLE inscripciones
  ADD COLUMN comparte_con_organizacion TINYINT(1) NOT NULL DEFAULT 0 AFTER consentimiento_at;

ALTER TABLE mails
  MODIFY COLUMN tipo ENUM('inscripcion','pago_confirmado','pago_rechazado','recordatorio','usuario','prueba','material','certificado','empresa') NOT NULL;
