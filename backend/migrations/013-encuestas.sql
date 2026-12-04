-- Encuesta de satisfacción: se activa por capacitación y puede ser obligatoria para el certificado.
-- Las respuestas se guardan sin datos de la persona (anónimas); en la inscripción solo queda cuándo respondió.
ALTER TABLE capacitaciones
  ADD COLUMN encuesta TINYINT(1) NOT NULL DEFAULT 0 AFTER asistencia_minima,
  ADD COLUMN encuesta_obligatoria TINYINT(1) NOT NULL DEFAULT 0 AFTER encuesta,
  ADD COLUMN encuesta_preguntas JSON DEFAULT NULL AFTER encuesta_obligatoria;

ALTER TABLE inscripciones
  ADD COLUMN encuesta_respondida_at DATETIME DEFAULT NULL AFTER certificado_emitido_at;

CREATE TABLE IF NOT EXISTS encuesta_respuestas (
  id CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  capacitacion_id CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  respuestas JSON NOT NULL,
  PRIMARY KEY (id),
  KEY capacitacion_id (capacitacion_id),
  CONSTRAINT encuesta_respuestas_ibfk_1 FOREIGN KEY (capacitacion_id) REFERENCES capacitaciones (id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

ALTER TABLE mails
  MODIFY COLUMN tipo ENUM('inscripcion','pago_confirmado','pago_rechazado','recordatorio','usuario','prueba','material','certificado','empresa','encuesta') NOT NULL;
