import nodemailer from 'nodemailer';
import pkg from 'sequelize';
const { Op } = pkg;
import { Mail } from '../models/index.js';

// Envío de mails por SMTP (Google Workspace). Sin SMTP_HOST configurado, los mails no se envían:
// se muestran en la terminal (modo de prueba para la compu).
//
// Cada mail se registra en la tabla mails y se envía en segundo plano: quien lo pide no espera
// la respuesta del servidor de correo. Si falla, la tarea automática lo reintenta (hasta 3 veces).

export const MAX_INTENTOS = 3;

let transporte = null;

const configurado = () => Boolean(process.env.SMTP_HOST);

const obtenerTransporte = () => {
  if (!transporte) {
    const puerto = Number(process.env.SMTP_PORT || 465);
    transporte = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: puerto,
      secure: puerto === 465,
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD } : undefined,
      connectionTimeout: 15_000,
      greetingTimeout: 15_000,
    });
  }
  return transporte;
};

const remitente = () =>
  process.env.MAIL_FROM || `CCIRR Capacitaciones <${process.env.SMTP_USER || 'capacitaciones@ccirr.org.ar'}>`;

export const estadoConfiguracion = () => ({
  modo: configurado() ? 'smtp' : 'consola',
  remitente: configurado() ? remitente() : null,
});

// Intenta enviar un mail ya registrado y anota el resultado
export const enviarRegistro = async (mail, { log = console.log } = {}) => {
  try {
    if (configurado()) {
      await obtenerTransporte().sendMail({
        from: remitente(),
        replyTo: process.env.MAIL_REPLY_TO || undefined,
        to: mail.destinatario,
        subject: mail.asunto,
        html: mail.html,
        text: mail.texto,
      });
    } else {
      log(`\n[mail de prueba, no enviado] Para: ${mail.destinatario}\nAsunto: ${mail.asunto}\n${mail.texto}\n`);
    }
    await mail.update({ estado: 'enviado', enviadoAt: new Date(), error: null, intentos: mail.intentos + 1 });
  } catch (error) {
    await mail.update({ estado: 'error', error: String(error.message).slice(0, 500), intentos: mail.intentos + 1 });
    console.error(`[mail] No se pudo enviar "${mail.asunto}" a ${mail.destinatario}: ${error.message}`);
  }
  return mail;
};

// Registra un mail y lo envía en segundo plano.
// Si es un duplicado (mismo recordatorio para la misma clase), devuelve null y no envía nada.
export const encolarMail = async (datos, { esperar = false } = {}) => {
  let mail;
  try {
    mail = await Mail.create({ ...datos, estado: 'pendiente' });
  } catch (error) {
    if (error.name === 'SequelizeUniqueConstraintError') return null;
    throw error;
  }
  const envio = enviarRegistro(mail);
  if (esperar) await envio;
  return mail;
};

// Reintenta los mails que fallaron hace más de 10 minutos (hasta MAX_INTENTOS)
export const reintentarFallidos = async () => {
  const fallidos = await Mail.findAll({
    where: {
      estado: 'error',
      intentos: { [Op.lt]: MAX_INTENTOS },
      updatedAt: { [Op.lt]: new Date(Date.now() - 10 * 60 * 1000) },
    },
    limit: 50,
  });
  for (const mail of fallidos) await enviarRegistro(mail);
  return fallidos.length;
};
