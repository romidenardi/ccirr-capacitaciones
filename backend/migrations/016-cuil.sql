-- CUIL de cada persona inscripta: campo configurable del formulario (no pedir, opcional u obligatorio)
ALTER TABLE inscripciones
  ADD COLUMN cuil VARCHAR(11) DEFAULT NULL AFTER dni;
