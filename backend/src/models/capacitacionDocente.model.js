import pkg from 'sequelize';
const { DataTypes } = pkg;
import sequelize from '../config/database.js';

// Qué usuarios con rol docente están asignados a cada capacitación
const CapacitacionDocente = sequelize.define(
  'CapacitacionDocente',
  {
    capacitacionId: { type: DataTypes.UUID, allowNull: false, primaryKey: true },
    usuarioId: { type: DataTypes.UUID, allowNull: false, primaryKey: true },
  },
  { tableName: 'capacitacion_docentes', timestamps: false },
);

export default CapacitacionDocente;
