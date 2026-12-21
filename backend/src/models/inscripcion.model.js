import pkg from 'sequelize';
const { DataTypes } = pkg;
import sequelize from '../config/database.js';
import { RESTRICCIONES } from '../utils/camposFormulario.js';

export const CANALES = ['mail', 'whatsapp', 'web', 'redes', 'colega', 'otro'];
// no_corresponde: capacitación sin costo para esta persona
export const ESTADOS_PAGO = ['no_corresponde', 'pendiente', 'confirmado', 'rechazado'];

const Inscripcion = sequelize.define(
  'Inscripcion',
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    capacitacionId: { type: DataTypes.UUID, allowNull: false },
    empresaId: { type: DataTypes.UUID, allowNull: true },
    nombre: { type: DataTypes.STRING(100), allowNull: false },
    apellido: { type: DataTypes.STRING(100), allowNull: false },
    // Lo que la persona escribió en el formulario; empresaId la vincula con la empresa cargada
    organizacion: { type: DataTypes.STRING(200), allowNull: true },
    // CUIT de la organización (o CUIT/CUIL propio si se inscribe a título personal), solo números
    cuit: { type: DataTypes.STRING(11), allowNull: true },
    cargo: { type: DataTypes.STRING(120), allowNull: true },
    dni: { type: DataTypes.STRING(15), allowNull: true },
    cuil: { type: DataTypes.STRING(11), allowNull: true },
    fechaNacimiento: { type: DataTypes.DATEONLY, allowNull: true },
    telefono: { type: DataTypes.STRING(40), allowNull: true },
    email: { type: DataTypes.STRING(200), allowNull: false, validate: { isEmail: true } },
    esSocio: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    // Lo que tenía que pagar al momento de inscribirse (null = sin costo). No cambia si después cambia el precio.
    monto: { type: DataTypes.DECIMAL(12, 2), allowNull: true },
    comoSeEntero: { type: DataTypes.ENUM(...CANALES), allowNull: true },
    restriccionAlimentaria: { type: DataTypes.ENUM(...RESTRICCIONES), allowNull: true },
    // Solo si eligió "otra": cuál
    restriccionOtra: { type: DataTypes.STRING(200), allowNull: true },
    comprobantePagoUrl: { type: DataTypes.STRING(500), allowNull: true },
    estadoPago: { type: DataTypes.ENUM(...ESTADOS_PAGO), allowNull: false, defaultValue: 'no_corresponde' },
    // Si el pago se rechazó: el motivo (se usa en el mail que recibe la persona)
    motivoRechazo: { type: DataTypes.STRING(500), allowNull: true },
    // Token del link personal que recibe por mail para ver su inscripción, material y certificado
    tokenAcceso: { type: DataTypes.STRING(64), allowNull: false, unique: true },
    // Código que se imprime en el certificado para validarlo
    codigoCertificado: { type: DataTypes.STRING(20), allowNull: true, unique: true },
    certificadoEmitidoAt: { type: DataTypes.DATE, allowNull: true },
    // Cuándo respondió la encuesta (las respuestas se guardan aparte, sin datos de la persona)
    encuestaRespondidaAt: { type: DataTypes.DATE, allowNull: true },
    // Cuándo aceptó el uso de sus datos personales
    consentimientoAt: { type: DataTypes.DATE, allowNull: true },
    // Aceptó que su organización vea su asistencia y su certificado (texto de consentimiento actual)
    comparteConOrganizacion: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    // Inscripciones cargadas juntas en un mismo formulario: el id de la inscripción de quien lo completó.
    // null = inscripción individual. La de quien completó el formulario tiene grupoId === id.
    grupoId: { type: DataTypes.UUID, allowNull: true },
  },
  {
    tableName: 'inscripciones',
    // Una persona se inscribe una sola vez por capacitación
    indexes: [{ unique: true, fields: ['capacitacion_id', 'email'] }, { fields: ['grupo_id'] }],
  },
);

export default Inscripcion;
