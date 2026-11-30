-- Material: nombre original y tamaño de los archivos; tipos de mail para avisar material y certificados
ALTER TABLE materiales
  ADD COLUMN nombre_archivo VARCHAR(255) DEFAULT NULL AFTER tipo,
  ADD COLUMN tamano INT UNSIGNED DEFAULT NULL AFTER nombre_archivo;

ALTER TABLE mails
  MODIFY COLUMN tipo ENUM('inscripcion','pago_confirmado','pago_rechazado','recordatorio','usuario','prueba','material','certificado') NOT NULL;
