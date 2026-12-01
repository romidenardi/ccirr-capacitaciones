import crypto from 'node:crypto';
import pkg from 'sequelize';
const { Op } = pkg;
import { Asistencia, Capacitacion, Clase, Empresa, Inscripcion } from '../models/index.js';
import { generarToken } from '../utils/inscripcion.js';
import { notificarAccesoEmpresa } from './notificaciones.service.js';

// Acceso de empresas: cada empresa con mail de contacto puede tener un link (token) para ver
// las capacitaciones de su personal. Solo se muestran las inscripciones que aceptaron compartir
// su asistencia y su certificado con la organización.

// Crea el link si no existe (o uno nuevo si se pide renovar) y lo envía al mail de contacto
export const enviarAcceso = async (empresaId, { renovar = false } = {}) => {
  const empresa = await Empresa.scope('conToken').findByPk(empresaId);
  if (!empresa?.emailContacto) return null;
  if (!empresa.tokenAcceso || renovar) await empresa.update({ tokenAcceso: generarToken(crypto.randomBytes(32)) });
  await notificarAccesoEmpresa(empresa);
  return empresa;
};

export const buscarPorToken = async (token) =>
  /^[a-f0-9]{64}$/.test(token) ? Empresa.scope('conToken').findOne({ where: { tokenAcceso: token } }) : null;

// Inscripciones visibles para la empresa, agrupadas por capacitación (las más recientes primero)
export const capacitacionesDeEmpresa = async (empresa) => {
  const inscripciones = await Inscripcion.findAll({
    where: { empresaId: empresa.id, comparteConOrganizacion: true },
    attributes: ['id', 'nombre', 'apellido', 'cargo', 'capacitacionId', 'codigoCertificado'],
    include: [{ model: Asistencia, as: 'asistencias', attributes: ['id'] }],
    order: [
      ['apellido', 'ASC'],
      ['nombre', 'ASC'],
    ],
  });
  if (inscripciones.length === 0) return [];

  const ids = [...new Set(inscripciones.map((i) => i.capacitacionId))];
  const capacitaciones = await Capacitacion.findAll({
    where: { id: { [Op.in]: ids } },
    attributes: ['id', 'nombre', 'entregaCertificado', 'estado'],
    include: [{ model: Clase, as: 'clases', attributes: ['fecha'] }],
  });

  return capacitaciones
    .map((c) => {
      const fechas = c.clases.map((k) => k.fecha).sort();
      return {
        id: c.id,
        nombre: c.nombre,
        estado: c.estado,
        entregaCertificado: c.entregaCertificado,
        desde: fechas[0] ?? null,
        hasta: fechas.at(-1) ?? null,
        totalClases: fechas.length,
        personas: inscripciones
          .filter((i) => i.capacitacionId === c.id)
          .map((i) => ({
            id: i.id,
            nombre: i.nombre,
            apellido: i.apellido,
            cargo: i.cargo,
            asistidas: i.asistencias.length,
            certificado: Boolean(i.codigoCertificado),
          })),
      };
    })
    .sort((a, b) => String(b.desde).localeCompare(String(a.desde)));
};
