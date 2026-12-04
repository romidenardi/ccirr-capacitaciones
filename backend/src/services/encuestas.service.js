import pkg from 'sequelize';
const { Op } = pkg;
import { Asistencia, Capacitacion, Clase, EncuestaRespuesta, Inscripcion, sequelize } from '../models/index.js';
import { httpError } from '../utils/httpError.js';
import { encuestaActiva, validarRespuestas } from '../utils/encuesta.js';
import { inicioDeClase } from '../mails/formato.js';
import { estaHabilitada, notificarCertificado } from './notificaciones.service.js';
import { cumpleCondiciones, emitir } from './certificados.service.js';

// Encuesta de satisfacción: cuándo se puede responder, guardar respuestas y emitir el certificado que faltaba

const ordenClases = [
  ['fecha', 'ASC'],
  ['horaInicio', 'ASC'],
];

// Se puede responder desde que empieza la última clase
export const disponibleDesde = (clases) => (clases.length ? inicioDeClase(clases.at(-1)) : null);

export const estadoEncuesta = (capacitacion, clases, ahora = new Date()) => {
  const desde = disponibleDesde(clases);
  const activa = encuestaActiva(capacitacion);
  return { activa, desde, disponible: activa && Boolean(desde) && desde <= ahora };
};

// Guarda las respuestas de una persona. La respuesta queda sin datos de quién respondió;
// en la inscripción solo se anota cuándo, para habilitar el certificado y no dejar responder dos veces.
export const responderEncuesta = async (inscripcion, respuestas, ahora = new Date()) => {
  const capacitacion = await Capacitacion.findByPk(inscripcion.capacitacionId);
  const clases = await Clase.findAll({ where: { capacitacionId: capacitacion.id }, order: ordenClases });
  const estado = estadoEncuesta(capacitacion, clases, ahora);
  if (!estado.activa) throw httpError('Esta capacitación no tiene encuesta.', 404);
  if (inscripcion.encuestaRespondidaAt) throw httpError('Ya respondiste la encuesta. ¡Gracias!', 409);
  if (!estaHabilitada(inscripcion)) throw httpError('La encuesta se habilita cuando se confirma el pago.', 403);
  if (!estado.disponible)
    throw httpError('La encuesta todavía no está disponible: se habilita con la última clase.', 403);

  const limpias = validarRespuestas(capacitacion.encuestaPreguntas, respuestas);
  await sequelize.transaction(async (transaction) => {
    // Solo si no respondió antes (evita duplicados si manda el formulario dos veces a la vez)
    const [cambiadas] = await Inscripcion.update(
      { encuestaRespondidaAt: ahora },
      { where: { id: inscripcion.id, encuestaRespondidaAt: null }, transaction },
    );
    if (cambiadas === 0) throw httpError('Ya respondiste la encuesta. ¡Gracias!', 409);
    await EncuestaRespuesta.create({ capacitacionId: capacitacion.id, respuestas: limpias }, { transaction });
  });
  inscripcion.encuestaRespondidaAt = ahora;

  return { certificado: await emitirSiCorresponde(inscripcion, capacitacion, clases.length) };
};

// Si con la encuesta ya cumple todo y la capacitación ya empezó a emitir certificados,
// se emite el suyo en el momento (si todavía no se emitió ninguno, se emite con el botón de siempre).
const emitirSiCorresponde = async (inscripcion, capacitacion, totalClases) => {
  if (!capacitacion.entregaCertificado || inscripcion.codigoCertificado) return null;
  const yaEmitidos = await Inscripcion.count({
    where: { capacitacionId: capacitacion.id, codigoCertificado: { [Op.ne]: null } },
  });
  if (!yaEmitidos) return null;
  const completa = await Inscripcion.findByPk(inscripcion.id, {
    include: [{ model: Asistencia, as: 'asistencias', attributes: ['claseId'] }],
  });
  if (!cumpleCondiciones(completa, capacitacion, totalClases)) return null;
  await emitir(completa);
  notificarCertificado(completa, capacitacion).catch((e) => console.error('[mail] Certificado:', e.message));
  return { codigo: completa.codigoCertificado, emitidoAt: completa.certificadoEmitidoAt };
};
