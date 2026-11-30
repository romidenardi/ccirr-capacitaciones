import pkg from 'sequelize';
const { DataTypes } = pkg;
import sequelize from '../config/database.js';

// Logos adicionales para los certificados (instituciones coorganizadoras, sponsors). El del CCIRR va siempre.
const Logo = sequelize.define(
  'Logo',
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    nombre: { type: DataTypes.STRING(120), allowNull: false },
    imagen: { type: DataTypes.STRING(255), allowNull: false },
  },
  { tableName: 'logos' },
);

export default Logo;
