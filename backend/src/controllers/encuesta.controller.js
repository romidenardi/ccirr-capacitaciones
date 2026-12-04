import { Capacitacion, Clase, EncuestaRespuesta, Inscripcion } from '../models/index.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { httpError } from '../utils/httpError.js';
import { encuestaActiva, encuestaRequerida, normalizarPreguntas, resumirResultados } from '../utils/encuesta.js';
import { estadoEncuesta } from '../services/encuestas.service.js';
import { notificarEncuesta } from '../services/notificaciones.service.js';
import { generarExcelEncuesta } from '../services/excel.service.js';

// Encuesta de satisfacción (administración): preguntas, resultados, aviso por mail y Excel de respuestas

const buscarCapacitacion = async (id) => {
  const capacitacion = await Capacitacion.findByPk(id);
  if (!capacitacion) throw httpError('Capacitación no encontrada.', 404);
  return capacitacion;
};

const clasesDe = (capacitacionId) =>
  Clase.findAll({
    where: { capacitacionId },
    attributes: ['fecha', 'horaInicio'],
    order: [
      ['fecha', 'ASC'],
      ['horaInicio', 'ASC'],
    ],
  });

// Las respuestas sin orden de llegada, para que no se puedan cruzar con la fecha en que respondió cada persona
const mezclar = (lista) => {
  const copia = [...lista];
  for (let i = copia.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copia[i], copia[j]] = [copia[j], copia[i]];
  }
  return copia;
};

const respuestasDe = async (capacitacionId) =>
  mezclar(
    (await EncuestaRespuesta.findAll({ where: { capacitacionId }, attributes: ['respuestas'] })).map(
      (r) => r.respuestas,
    ),
  );

export const getEncuesta = asyncHandler(async (req, res) => {
  const capacitacion = await buscarCapacitacion(req.params.capacitacionId);
  const estado = estadoEncuesta(capacitacion, await clasesDe(capacitacion.id));
  const preguntas = capacitacion.encuestaPreguntas || [];
  const respuestas = await respuestasDe(capacitacion.id);
  const habilitadas = await Inscripcion.count({
    where: { capacitacionId: capacitacion.id, estadoPago: ['no_corresponde', 'confirmado'] },
  });
  const pendientes = await Inscripcion.count({
    where: {
      capacitacionId: capacitacion.id,
      estadoPago: ['no_corresponde', 'confirmado'],
      encuestaRespondidaAt: null,
    },
  });
  res.json({
    capacitacion: {
      id: capacitacion.id,
      nombre: capacitacion.nombre,
      encuesta: capacitacion.encuesta,
      encuestaObligatoria: capacitacion.encuestaObligatoria,
      entregaCertificado: capacitacion.entregaCertificado,
      requerida: encuestaRequerida(capacitacion),
      inscriptos: await Inscripcion.count({ where: { capacitacionId: capacitacion.id } }),
    },
    preguntas,
    disponible: estado.disponible,
    disponibleDesde: estado.desde,
    habilitadas,
    pendientes,
    respondidas: respuestas.length,
    resultados: resumirResultados(preguntas, respuestas),
  });
});

// Guarda las preguntas. Con respuestas ya cargadas no se pueden cambiar (se mezclarían resultados distintos).
export const guardarPreguntas = asyncHandler(async (req, res) => {
  const capacitacion = await buscarCapacitacion(req.params.capacitacionId);
  const respondidas = await EncuestaRespuesta.count({ where: { capacitacionId: capacitacion.id } });
  if (respondidas) {
    throw httpError(
      `Ya hay ${respondidas} ${respondidas === 1 ? 'respuesta' : 'respuestas'}: las preguntas no se pueden cambiar para no mezclar resultados.`,
      409,
    );
  }
  const preguntas = normalizarPreguntas(req.body.preguntas);
  await capacitacion.update({ encuestaPreguntas: preguntas.length ? preguntas : null });
  res.json({ preguntas });
});

// Invita por mail a quienes todavía no respondieron (solo inscripciones habilitadas)
export const avisarEncuesta = asyncHandler(async (req, res) => {
  const capacitacion = await buscarCapacitacion(req.params.capacitacionId);
  if (!encuestaActiva(capacitacion)) throw httpError('Activá la encuesta y cargá al menos una pregunta.');
  const estado = estadoEncuesta(capacitacion, await clasesDe(capacitacion.id));
  if (!estado.disponible) {
    throw httpError('La encuesta se habilita cuando empieza la última clase. Mandá el aviso desde ese momento.');
  }
  res.status(202).json({ enviados: await notificarEncuesta(capacitacion) });
});

export const exportarEncuesta = asyncHandler(async (req, res) => {
  const capacitacion = await buscarCapacitacion(req.params.capacitacionId);
  const libro = await generarExcelEncuesta({
    capacitacion,
    preguntas: capacitacion.encuestaPreguntas || [],
    respuestas: await respuestasDe(capacitacion.id),
  });
  const nombre = `encuesta-${capacitacion.nombre}`
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^\w-]+/g, '-')
    .slice(0, 80);
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="${nombre}.xlsx"`);
  await libro.xlsx.write(res);
  res.end();
});
