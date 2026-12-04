import pkg from 'sequelize';
const { DataTypes } = pkg;
import sequelize from '../config/database.js';

export const ROLES = ['administrador', 'docente'];

// Personas del CCIRR que usan la plataforma: administración (todo) o docentes (material y asistencia
// de las capacitaciones que tienen asignadas). La contraseña se guarda cifrada (nunca en texto)
const Usuario = sequelize.define(
  'Usuario',
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    nombre: { type: DataTypes.STRING(120), allowNull: false },
    email: { type: DataTypes.STRING(200), allowNull: false, unique: true, validate: { isEmail: true } },
    rol: { type: DataTypes.ENUM(...ROLES), allowNull: false, defaultValue: 'administrador' },
    passwordHash: { type: DataTypes.STRING(255), allowNull: false },
    activo: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    // Contraseña temporal (creada o restablecida por otra persona): hay que cambiarla al ingresar
    debeCambiarPassword: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    // Sube al cambiar o restablecer la contraseña y al desactivar: invalida las sesiones abiertas
    sesionVersion: { type: DataTypes.INTEGER.UNSIGNED, allowNull: false, defaultValue: 0 },
    ultimoIngreso: { type: DataTypes.DATE, allowNull: true },
  },
  { tableName: 'usuarios' },
);

export default Usuario;
