-- Registro de mails enviados (confirmaciones, pagos, recordatorios, usuarios)
CREATE TABLE IF NOT EXISTS mails (
  id CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  tipo ENUM('inscripcion','pago_confirmado','pago_rechazado','recordatorio','usuario','prueba') NOT NULL,
  inscripcion_id CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL,
  clase_id CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL,
  destinatario VARCHAR(200) NOT NULL,
  asunto VARCHAR(300) NOT NULL,
  html TEXT NOT NULL,
  texto TEXT NOT NULL,
  estado ENUM('pendiente','enviado','error') NOT NULL DEFAULT 'pendiente',
  intentos TINYINT UNSIGNED NOT NULL DEFAULT 0,
  error VARCHAR(500) DEFAULT NULL,
  enviado_at DATETIME DEFAULT NULL,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY mails_tipo_inscripcion_id_clase_id (tipo, inscripcion_id, clase_id),
  KEY inscripcion_id (inscripcion_id),
  KEY clase_id (clase_id),
  KEY mails_estado (estado),
  CONSTRAINT mails_ibfk_1 FOREIGN KEY (inscripcion_id) REFERENCES inscripciones (id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT mails_ibfk_2 FOREIGN KEY (clase_id) REFERENCES clases (id) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
