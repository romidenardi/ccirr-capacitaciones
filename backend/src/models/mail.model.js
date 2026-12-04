import pkg from 'sequelize';
const { DataTypes } = pkg;
import sequelize from '../config/database.js';

export const TIPOS_MAIL = [
  'inscripcion',
  'pago_confirmado',
  'pago_rechazado',
  'recordatorio',
  'usuario',
  'prueba',
  'material',
  'certificado',
  'empresa',
  'encuesta',
  'recuperar_inscripcion',
];
export const ESTADOS_MAIL = ['pendiente', 'enviado', 'error'];

// Registro de cada mail: qué se mandó, a quién y si salió. Guarda el contenido para poder reintentarlo.
const Mail = sequelize.define(
  'Mail',
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    tipo: { type: DataTypes.ENUM(...TIPOS_MAIL), allowNull: false },
    inscripcionId: { type: DataTypes.UUID, allowNull: true },
    // Solo en los recordatorios: de qué clase es (evita mandar dos veces el mismo)
    claseId: { type: DataTypes.UUID, allowNull: true },
    destinatario: { type: DataTypes.STRING(200), allowNull: false },
    asunto: { type: DataTypes.STRING(300), allowNull: false },
    html: { type: DataTypes.TEXT, allowNull: false },
    texto: { type: DataTypes.TEXT, allowNull: false },
    estado: { type: DataTypes.ENUM(...ESTADOS_MAIL), allowNull: false, defaultValue: 'pendiente' },
    intentos: { type: DataTypes.TINYINT.UNSIGNED, allowNull: false, defaultValue: 0 },
    error: { type: DataTypes.STRING(500), allowNull: true },
    enviadoAt: { type: DataTypes.DATE, allowNull: true },
  },
  {
    tableName: 'mails',
    // Un recordatorio por persona y por clase (los demás tipos no llevan clase y se pueden repetir)
    indexes: [{ unique: true, fields: ['tipo', 'inscripcion_id', 'clase_id'] }, { fields: ['estado'] }],
  },
);

export default Mail;
