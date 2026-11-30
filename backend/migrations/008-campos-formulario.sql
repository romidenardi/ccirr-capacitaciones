-- Formulario de inscripción configurable por capacitación y restricción alimentaria.
-- Teléfono, cargo y organización pasan a ser opcionales en la base: cada capacitación decide si los pide.
ALTER TABLE capacitaciones
  ADD COLUMN campos_formulario JSON DEFAULT NULL AFTER cupo;

ALTER TABLE inscripciones
  MODIFY COLUMN organizacion VARCHAR(200) DEFAULT NULL,
  MODIFY COLUMN cargo VARCHAR(120) DEFAULT NULL,
  MODIFY COLUMN telefono VARCHAR(40) DEFAULT NULL,
  ADD COLUMN restriccion_alimentaria ENUM('no','celiaco','vegano','vegetariano','otra') DEFAULT NULL AFTER como_se_entero,
  ADD COLUMN restriccion_otra VARCHAR(200) DEFAULT NULL AFTER restriccion_alimentaria;
