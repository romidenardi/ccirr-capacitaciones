import pkg from 'sequelize';
const { Op } = pkg;
import { Capacitacion, Clase, Inscripcion, Mail } from '../models/index.js';
import { encolarMail } from './mail.service.js';
import {
  mailInscripcion,
  mailPagoConfirmado,
  mailPagoRechazado,
  mailRecordatorio,
  mailUsuario,
} from '../mails/plantillas.js';

// Qué mail se manda y cuándo. Las plantillas están en src/mails/plantillas.js.

// Habilitada = sin costo o con el pago confirmado: recién ahí recibe el link virtual
export const estaHabilitada = (inscripcion) => ['no_corresponde', 'confirmado'].includes(inscripcion.estadoPago);

const datosDe = async (inscripcionId) => {
  const inscripcion = await Inscripcion.findByPk(inscripcionId);
  if (!inscripcion) return null;
  const capacitacion = await Capacitacion.findByPk(inscripcion.capacitacionId);
  const clases = await Clase.findAll({
    where: { capacitacionId: capacitacion.id },
    order: [
      ['fecha', 'ASC'],
      ['horaInicio', 'ASC'],
    ],
  });
  return { inscripcion, capacitacion, clases };
};

const registrar = (tipo, inscripcion, contenido, extra = {}) =>
  encolarMail({ tipo, inscripcionId: inscripcion.id, destinatario: inscripcion.email, ...contenido, ...extra });

export const notificarInscripcion = async (inscripcionId) => {
  const datos = await datosDe(inscripcionId);
  if (!datos) return null;
  const contenido = mailInscripcion({ ...datos, habilitada: estaHabilitada(datos.inscripcion) });
  return registrar('inscripcion', datos.inscripcion, contenido);
};

// Avisa el resultado de la revisión del pago (confirmado o rechazado)
export const notificarPago = async (inscripcionId) => {
  const datos = await datosDe(inscripcionId);
  if (!datos) return null;
  const { inscripcion } = datos;
  if (inscripcion.estadoPago === 'confirmado')
    return registrar('pago_confirmado', inscripcion, mailPagoConfirmado(datos));
  if (inscripcion.estadoPago === 'rechazado') return registrar('pago_rechazado', inscripcion, mailPagoRechazado(datos));
  return null;
};

export const notificarUsuario = ({ usuario, passwordTemporal, motivo }) =>
  encolarMail({
    tipo: 'usuario',
    destinatario: usuario.email,
    ...mailUsuario({
      nombre: usuario.nombre,
      email: usuario.email,
      passwordTemporal,
      motivo,
      urlIngreso: `${process.env.APP_URL}/login`,
    }),
  });

// ---------- Recordatorios ----------

const HORAS_ANTES = 24;
const HORA = 60 * 60 * 1000;

// Las fechas y horas de las clases están en hora de Argentina (UTC-3, sin horario de verano)
export const inicioDeClase = (clase) => new Date(`${clase.fecha}T${String(clase.horaInicio).slice(0, 5)}:00-03:00`);

// Clases que empiezan dentro de las próximas 24 horas: recordatorio a cada persona inscripta,
// salvo pagos rechazados y quienes se inscribieron cuando ya faltaban menos de 24 horas
// (acaban de recibir la confirmación con los mismos datos). Nunca se repite: lo impide la base.
export const enviarRecordatorios = async (ahora = new Date()) => {
  const hasta = new Date(ahora.getTime() + HORAS_ANTES * HORA);
  const fechas = [ahora, hasta].map((f) => new Date(f.getTime() - 3 * HORA).toISOString().slice(0, 10));

  const clases = await Clase.findAll({
    where: { fecha: { [Op.between]: fechas } },
    include: [{ model: Capacitacion, where: { estado: 'publicada' } }],
  });

  let enviados = 0;
  for (const clase of clases) {
    const inicio = inicioDeClase(clase);
    if (inicio <= ahora || inicio > hasta) continue;

    const todas = await Clase.findAll({
      where: { capacitacionId: clase.capacitacionId },
      order: [
        ['fecha', 'ASC'],
        ['horaInicio', 'ASC'],
      ],
      attributes: ['id'],
    });
    const numero = todas.findIndex((c) => c.id === clase.id) + 1;

    const inscripciones = await Inscripcion.findAll({
      where: {
        capacitacionId: clase.capacitacionId,
        estadoPago: { [Op.ne]: 'rechazado' },
        createdAt: { [Op.lt]: new Date(inicio.getTime() - HORAS_ANTES * HORA) },
      },
    });
    const yaEnviados = new Set(
      (
        await Mail.findAll({
          where: { tipo: 'recordatorio', claseId: clase.id },
          attributes: ['inscripcionId'],
        })
      ).map((m) => m.inscripcionId),
    );

    for (const inscripcion of inscripciones) {
      if (yaEnviados.has(inscripcion.id)) continue;
      const contenido = mailRecordatorio({
        inscripcion,
        capacitacion: clase.Capacitacion,
        clase,
        numero,
        total: todas.length,
        habilitada: estaHabilitada(inscripcion),
      });
      if (await registrar('recordatorio', inscripcion, contenido, { claseId: clase.id })) enviados += 1;
    }
  }
  return enviados;
};
