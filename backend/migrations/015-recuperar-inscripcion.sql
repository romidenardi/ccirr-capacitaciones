-- Nuevo tipo de mail: los links de "Mi inscripción" para quien perdió el mail original
ALTER TABLE mails
  MODIFY COLUMN tipo ENUM('inscripcion','pago_confirmado','pago_rechazado','recordatorio','usuario','prueba','material','certificado','empresa','encuesta','recuperar_inscripcion') NOT NULL;
