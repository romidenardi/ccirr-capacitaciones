-- Rol de cada usuario: administración (todo) o docente (material y asistencia de las capacitaciones asignadas)
ALTER TABLE usuarios
  ADD COLUMN rol ENUM('administrador','docente') NOT NULL DEFAULT 'administrador' AFTER email;

-- Docentes asignados a cada capacitación
CREATE TABLE IF NOT EXISTS capacitacion_docentes (
  capacitacion_id CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  usuario_id CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL,
  PRIMARY KEY (capacitacion_id, usuario_id),
  UNIQUE KEY capacitacion_docentes_usuarioId_capacitacionId_unique (capacitacion_id, usuario_id),
  KEY usuario_id (usuario_id),
  CONSTRAINT capacitacion_docentes_ibfk_1 FOREIGN KEY (capacitacion_id) REFERENCES capacitaciones (id) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT capacitacion_docentes_ibfk_2 FOREIGN KEY (usuario_id) REFERENCES usuarios (id) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
