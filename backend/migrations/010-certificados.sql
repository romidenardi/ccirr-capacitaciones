-- Certificados: firmantes, logos adicionales, configuración por capacitación y fecha de emisión
CREATE TABLE IF NOT EXISTS firmantes (
  id CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  nombre VARCHAR(120) NOT NULL,
  cargo VARCHAR(120) NOT NULL,
  imagen VARCHAR(255) DEFAULT NULL,
  por_defecto TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS logos (
  id CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  nombre VARCHAR(120) NOT NULL,
  imagen VARCHAR(255) NOT NULL,
  created_at DATETIME NOT NULL,
  updated_at DATETIME NOT NULL,
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

ALTER TABLE capacitaciones
  ADD COLUMN certificado_config JSON DEFAULT NULL AFTER campos_formulario;

ALTER TABLE inscripciones
  ADD COLUMN certificado_emitido_at DATETIME DEFAULT NULL AFTER codigo_certificado;
