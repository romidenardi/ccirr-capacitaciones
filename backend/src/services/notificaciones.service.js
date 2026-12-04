import pkg from 'sequelize';
const { Op } = pkg;
import { Capacitacion, Clase, Inscripcion, Mail, Material } from '../models/index.js';
import { encolarMail } from './mail.service.js';
import {
  mailInscripcion,
  mailPagoConfirmado,
  mailPagoRechazado,
  mailRecordatorio,
  mailUsuario,
  mailMaterial,
  mailCertificado,
  mailAccesoEmpresa,
  mailEncuesta,
  mailLinksInscripcion,
} from '../mails/plantillas.js';
import { inicioDeClase } from '../mails/formato.js';
import { datosGrupo } from './grupos.service.js';
import { encuestaRequerida } from '../utils/encuesta.js';

// Qué mail se manda y cuándo. Las plantillas están en src/mails/plantillas.js.

// Link personal de cada inscripción: su página "Mi inscripción"
export const urlPersonal = (inscripcion) => `${process.env.APP_URL}/mi-inscripcion/${inscripcion.tokenAcceso}`;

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
  const contenido = mailInscripcion({
    ...datos,
    habilitada: estaHabilitada(datos.inscripcion),
    urlPersonal: urlPersonal(datos.inscripcion),
    grupo: await datosGrupo(datos.inscripcion),
  });
  return registrar('inscripcion', datos.inscripcion, contenido);
};

// Avisa el resultado de la revisión del pago (confirmado o rechazado)
// Avisa el resultado de la revisión del pago (confirmado o rechazado).
// En un grupo, el rechazo le llega solo a quien gestiona el pago, salvo que se pida explícitamente (reenvío).
export const notificarPago = async (inscripcionId, { aCualquierIntegrante = false } = {}) => {
  const datos = await datosDe(inscripcionId);
  if (!datos) return null;
  const { inscripcion } = datos;
  const grupo = await datosGrupo(inscripcion);
  const extra = { ...datos, urlPersonal: urlPersonal(inscripcion), grupo };
  if (inscripcion.estadoPago === 'confirmado') {
    return registrar('pago_confirmado', inscripcion, mailPagoConfirmado(extra));
  }
  if (inscripcion.estadoPago === 'rechazado') {
    if (grupo && !grupo.soyResponsable && !aCualquierIntegrante) return null;
    return registrar('pago_rechazado', inscripcion, mailPagoRechazado(extra));
  }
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
      rol: usuario.rol,
      urlIngreso: `${process.env.APP_URL}/login`,
    }),
  });

// ---------- Recordatorios ----------

const HORAS_ANTES = 24;
const HORA = 60 * 60 * 1000;

export { inicioDeClase };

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
        urlPersonal: urlPersonal(inscripcion),
        grupo: await datosGrupo(inscripcion),
      });
      if (await registrar('recordatorio', inscripcion, contenido, { claseId: clase.id })) enviados += 1;
    }
  }
  return enviados;
};

// ---------- Material ----------

// Avisa a cada inscripción habilitada que hay material. Devuelve a cuántas personas se les envió.
export const notificarMaterial = async (capacitacionId) => {
  const capacitacion = await Capacitacion.findByPk(capacitacionId);
  const materiales = await Material.findAll({
    where: { capacitacionId },
    order: [
      ['createdAt', 'ASC'],
      ['titulo', 'ASC'],
    ],
  });
  if (!capacitacion || materiales.length === 0) return 0;
  const inscripciones = await Inscripcion.findAll({
    where: { capacitacionId, estadoPago: ['no_corresponde', 'confirmado'] },
  });
  for (const inscripcion of inscripciones) {
    const contenido = mailMaterial({ inscripcion, capacitacion, materiales, urlPersonal: urlPersonal(inscripcion) });
    await registrar('material', inscripcion, contenido);
  }
  return inscripciones.length;
};

// ---------- Certificado ----------

export const notificarCertificado = async (inscripcion, capacitacion) =>
  registrar(
    'certificado',
    inscripcion,
    mailCertificado({ inscripcion, capacitacion, urlPersonal: urlPersonal(inscripcion) }),
  );

// ---------- Encuesta ----------

// Invita a responder la encuesta a cada inscripción habilitada que todavía no respondió.
// Devuelve a cuántas personas se les envió.
export const notificarEncuesta = async (capacitacion) => {
  const inscripciones = await Inscripcion.findAll({
    where: {
      capacitacionId: capacitacion.id,
      estadoPago: ['no_corresponde', 'confirmado'],
      encuestaRespondidaAt: null,
    },
  });
  for (const inscripcion of inscripciones) {
    const contenido = mailEncuesta({
      inscripcion,
      capacitacion,
      cantidad: capacitacion.encuestaPreguntas.length,
      requerida: encuestaRequerida(capacitacion),
      urlEncuesta: `${urlPersonal(inscripcion)}#encuesta`,
    });
    await registrar('encuesta', inscripcion, contenido);
  }
  return inscripciones.length;
};

// ---------- Recuperar "Mi inscripción" ----------

// Manda a un mail los links de todas sus inscripciones (las 20 más recientes). Si no hay ninguna, no manda nada.
export const notificarLinksInscripcion = async (email) => {
  const inscripciones = await Inscripcion.findAll({
    where: { email },
    include: [
      {
        model: Capacitacion,
        attributes: ['nombre', 'estado'],
        include: [{ model: Clase, as: 'clases', attributes: ['fecha'] }],
      },
    ],
    order: [['createdAt', 'DESC']],
    limit: 20,
  });
  if (!inscripciones.length) return null;
  const contenido = mailLinksInscripcion({
    nombre: inscripciones[0].nombre,
    inscripciones: inscripciones.map((i) => ({
      capacitacion: i.Capacitacion.nombre,
      desde: i.Capacitacion.clases.map((c) => c.fecha).sort()[0] ?? null,
      cancelada: i.Capacitacion.estado === 'cancelada',
      url: urlPersonal(i),
    })),
  });
  return encolarMail({ tipo: 'recuperar_inscripcion', destinatario: email, ...contenido });
};

// ---------- Acceso de empresas ----------

export const urlEmpresa = (empresa) => `${process.env.APP_URL}/empresa/${empresa.tokenAcceso}`;

export const notificarAccesoEmpresa = (empresa) =>
  encolarMail({
    tipo: 'empresa',
    destinatario: empresa.emailContacto,
    ...mailAccesoEmpresa({ empresa, url: urlEmpresa(empresa) }),
  });
