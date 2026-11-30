import pkg from 'sequelize';
const { DataTypes } = pkg;
import sequelize from '../config/database.js';

// Quien firma los certificados: nombre, cargo e imagen de la firma (PNG o JPG, idealmente con fondo transparente)
const Firmante = sequelize.define(
  'Firmante',
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    nombre: { type: DataTypes.STRING(120), allowNull: false },
    cargo: { type: DataTypes.STRING(120), allowNull: false },
    // Clave del archivo de la firma (ej. firmas/3f2a….png). Sin imagen, se imprime solo la línea.
    imagen: { type: DataTypes.STRING(255), allowNull: true },
    // Se propone en las capacitaciones nuevas
    porDefecto: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
  },
  { tableName: 'firmantes' },
);

export default Firmante;
