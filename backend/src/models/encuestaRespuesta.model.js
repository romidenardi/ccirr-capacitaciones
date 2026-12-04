import pkg from 'sequelize';
const { DataTypes } = pkg;
import sequelize from '../config/database.js';

// Una respuesta a la encuesta de satisfacción. Es anónima: no guarda quién respondió ni cuándo
// (la fecha quedaría unida a la de la inscripción). Respuestas: { idPregunta: valor }.
const EncuestaRespuesta = sequelize.define(
  'EncuestaRespuesta',
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    capacitacionId: { type: DataTypes.UUID, allowNull: false },
    respuestas: { type: DataTypes.JSON, allowNull: false },
  },
  { tableName: 'encuesta_respuestas', timestamps: false },
);

export default EncuestaRespuesta;
