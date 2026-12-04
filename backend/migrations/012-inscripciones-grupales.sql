-- Inscripciones grupales: varias personas de la misma organización cargadas en un solo formulario.
-- grupo_id es el id de la inscripción de quien completó el formulario (null = inscripción individual).
ALTER TABLE inscripciones
  ADD COLUMN grupo_id CHAR(36) CHARACTER SET utf8mb4 COLLATE utf8mb4_bin DEFAULT NULL AFTER comparte_con_organizacion,
  ADD KEY inscripciones_grupo_id (grupo_id);
