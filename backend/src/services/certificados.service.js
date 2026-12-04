import pkg from 'sequelize';
const { Op } = pkg;
import { Asistencia, Capacitacion, Clase, Firmante, Inscripcion, Logo } from '../models/index.js';
import { generarCodigo, resolverCertificado } from '../utils/certificado.js';
import { resumenAsistencia } from '../utils/inscripcion.js';
import { estaHabilitada } from './notificaciones.service.js';
import { encuestaRequerida } from '../utils/encuesta.js';

// Quién recibe certificado: capacitación con certificado, inscripción habilitada (sin costo o pago confirmado),
// asistencia mínima alcanzada y, si la encuesta es obligatoria, la encuesta respondida.

const ordenClases = [
  ['fecha', 'ASC'],
  ['horaInicio', 'ASC'],
];

export const cumpleCondiciones = (inscripcion, capacitacion, totalClases) => {
  const asistidas = inscripcion.asistencias?.length ?? 0;
  return (
    Boolean(capacitacion.entregaCertificado) &&
    estaHabilitada(inscripcion) &&
    resumenAsistencia(asistidas, totalClases, capacitacion.asistenciaMinima).cumple &&
    (!encuestaRequerida(capacitacion) || Boolean(inscripcion.encuestaRespondidaAt))
  );
};

// Inscripciones que cumplen las condiciones y todavía no tienen certificado
export const pendientesDeEmitir = async (capacitacion) => {
  const totalClases = await Clase.count({ where: { capacitacionId: capacitacion.id } });
  const inscripciones = await Inscripcion.findAll({
    where: { capacitacionId: capacitacion.id, codigoCertificado: null },
    include: [{ model: Asistencia, as: 'asistencias', attributes: ['claseId'] }],
  });
  return inscripciones.filter((i) => cumpleCondiciones(i, capacitacion, totalClases));
};

// Asigna un código único (si por azar se repite, prueba otro)
export const emitir = async (inscripcion) => {
  for (let intento = 0; intento < 5; intento += 1) {
    const codigo = generarCodigo();
    if (!(await Inscripcion.findOne({ where: { codigoCertificado: codigo }, attributes: ['id'] }))) {
      await inscripcion.update({ codigoCertificado: codigo, certificadoEmitidoAt: new Date() });
      return inscripcion;
    }
  }
  throw new Error('No se pudo generar un código de certificado único.');
};

// Todo lo que necesita el PDF
export const datosParaPdf = async (capacitacion, persona) => {
  const clases = await Clase.findAll({ where: { capacitacionId: capacitacion.id }, order: ordenClases });
  const firmantes = await Firmante.findAll({ order: [['createdAt', 'ASC']] });
  const logos = await Logo.findAll({ order: [['createdAt', 'ASC']] });
  const config = resolverCertificado(capacitacion, firmantes, logos);
  return {
    nombre: persona.nombre,
    apellido: persona.apellido,
    dni: persona.dni,
    codigo: persona.codigoCertificado,
    emitidoAt: persona.certificadoEmitidoAt,
    capacitacion,
    clases,
    firmantes: config.firmantes,
    logos: config.logos,
    urlValidacion: `${process.env.APP_URL}/validar/${persona.codigoCertificado}`,
  };
};

export const buscarPorCodigo = (codigo) =>
  Inscripcion.findOne({
    where: { codigoCertificado: codigo, certificadoEmitidoAt: { [Op.ne]: null } },
    include: [{ model: Capacitacion }],
  });
