import { Inscripcion } from '../models/index.js';

// Inscripciones grupales: varias personas cargadas en un mismo formulario comparten grupoId
// (el id de la inscripción de quien lo completó). Quien completó el formulario gestiona el pago del grupo.
// Si esa persona se dio de baja, la reemplaza la primera que queda.

export const MAXIMO_PERSONAS = 10;

export const integrantesDe = (grupoId, opciones = {}) =>
  Inscripcion.findAll({
    where: { grupoId },
    order: [
      ['createdAt', 'ASC'],
      ['apellido', 'ASC'],
      ['nombre', 'ASC'],
    ],
    ...opciones,
  });

// Resumen del grupo visto desde una inscripción. null si es individual (o si del grupo queda una sola persona).
export const resumenGrupo = (inscripcion, integrantes) => {
  if (!inscripcion.grupoId || integrantes.length < 2) return null;
  const responsable = integrantes.find((i) => i.id === inscripcion.grupoId) || integrantes[0];
  const total = integrantes.reduce((suma, i) => suma + Number(i.monto || 0), 0);
  return {
    id: inscripcion.grupoId,
    cantidad: integrantes.length,
    soyResponsable: inscripcion.id === responsable.id,
    responsableId: responsable.id,
    responsable: `${responsable.nombre} ${responsable.apellido}`,
    total: total || null,
    nombres: integrantes.map((i) => `${i.nombre} ${i.apellido}`),
  };
};

export const datosGrupo = async (inscripcion) =>
  inscripcion.grupoId ? resumenGrupo(inscripcion, await integrantesDe(inscripcion.grupoId)) : null;

// Para listados: un resumen por grupo, con una sola consulta
export const gruposDe = async (inscripciones) => {
  const ids = [...new Set(inscripciones.map((i) => i.grupoId).filter(Boolean))];
  if (ids.length === 0) return new Map();
  const todos = await Inscripcion.findAll({
    where: { grupoId: ids },
    attributes: ['id', 'grupoId', 'nombre', 'apellido', 'monto', 'createdAt'],
    order: [
      ['createdAt', 'ASC'],
      ['apellido', 'ASC'],
      ['nombre', 'ASC'],
    ],
  });
  const porGrupo = new Map(ids.map((id) => [id, todos.filter((i) => i.grupoId === id)]));
  return porGrupo;
};
