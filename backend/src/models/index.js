import sequelize from '../config/database.js';
import Capacitacion from './capacitacion.model.js';
import Clase from './clase.model.js';
import Material from './material.model.js';
import Empresa from './empresa.model.js';
import Inscripcion from './inscripcion.model.js';
import Usuario from './usuario.model.js';
import Asistencia from './asistencia.model.js';
import Mail from './mail.model.js';
import Firmante from './firmante.model.js';
import Logo from './logo.model.js';
import EncuestaRespuesta from './encuestaRespuesta.model.js';
import CapacitacionDocente from './capacitacionDocente.model.js';

// Una capacitación tiene clases, material e inscripciones. Al borrarla se borran sus clases y su material, pero no se puede
// borrar si tiene inscripciones (RESTRICT): primero hay que cancelarla o borrar las inscripciones a mano.
Capacitacion.hasMany(Clase, { as: 'clases', foreignKey: 'capacitacionId', onDelete: 'CASCADE' });
Clase.belongsTo(Capacitacion, { foreignKey: 'capacitacionId' });

Capacitacion.hasMany(Material, { as: 'materiales', foreignKey: 'capacitacionId', onDelete: 'CASCADE' });
Material.belongsTo(Capacitacion, { foreignKey: 'capacitacionId' });

Capacitacion.hasMany(Inscripcion, { as: 'inscripciones', foreignKey: 'capacitacionId', onDelete: 'RESTRICT' });
Inscripcion.belongsTo(Capacitacion, { foreignKey: 'capacitacionId' });

Empresa.hasMany(Inscripcion, { as: 'inscripciones', foreignKey: 'empresaId', onDelete: 'SET NULL' });
Inscripcion.belongsTo(Empresa, { foreignKey: 'empresaId' });

// Asistencia: qué persona inscripta vino a qué clase. Si se borra la inscripción o la clase, se borra su asistencia.
Inscripcion.hasMany(Asistencia, { as: 'asistencias', foreignKey: 'inscripcionId', onDelete: 'CASCADE' });
Asistencia.belongsTo(Inscripcion, { foreignKey: 'inscripcionId' });
Clase.hasMany(Asistencia, { as: 'asistencias', foreignKey: 'claseId', onDelete: 'CASCADE' });
Asistencia.belongsTo(Clase, { foreignKey: 'claseId' });

// Docentes asignados a cada capacitación (usuarios con rol docente)
Capacitacion.belongsToMany(Usuario, {
  through: CapacitacionDocente,
  as: 'docentes',
  foreignKey: 'capacitacionId',
  otherKey: 'usuarioId',
});
Usuario.belongsToMany(Capacitacion, {
  through: CapacitacionDocente,
  as: 'capacitacionesAsignadas',
  foreignKey: 'usuarioId',
  otherKey: 'capacitacionId',
});

// Respuestas de la encuesta: anónimas, solo saben de qué capacitación son
Capacitacion.hasMany(EncuestaRespuesta, {
  as: 'respuestasEncuesta',
  foreignKey: 'capacitacionId',
  onDelete: 'CASCADE',
});
EncuestaRespuesta.belongsTo(Capacitacion, { foreignKey: 'capacitacionId' });

// Mails: si se borra la inscripción se borra su registro; si se borra la clase, el recordatorio queda sin clase
Inscripcion.hasMany(Mail, { as: 'mails', foreignKey: 'inscripcionId', onDelete: 'CASCADE' });
Mail.belongsTo(Inscripcion, { foreignKey: 'inscripcionId' });
Clase.hasMany(Mail, { as: 'mails', foreignKey: 'claseId', onDelete: 'SET NULL' });
Mail.belongsTo(Clase, { foreignKey: 'claseId' });

export {
  sequelize,
  Asistencia,
  EncuestaRespuesta,
  CapacitacionDocente,
  Mail,
  Firmante,
  Logo,
  Capacitacion,
  Clase,
  Material,
  Empresa,
  Inscripcion,
  Usuario,
};
