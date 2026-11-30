import { Mail } from '../models/index.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { httpError } from '../utils/httpError.js';
import { encolarMail, enviarRegistro, estadoConfiguracion } from '../services/mail.service.js';
import { mailPrueba } from '../mails/plantillas.js';

// Últimos mails (?estado=enviado|error|pendiente), sin el contenido
export const listMails = asyncHandler(async (req, res) => {
  const where = ['enviado', 'error', 'pendiente'].includes(req.query.estado) ? { estado: req.query.estado } : {};
  const mails = await Mail.findAll({
    where,
    attributes: ['id', 'tipo', 'destinatario', 'asunto', 'estado', 'intentos', 'error', 'createdAt', 'enviadoAt'],
    order: [['createdAt', 'DESC']],
    limit: 200,
  });
  res.json({ configuracion: estadoConfiguracion(), mails });
});

// Mail de prueba a la casilla de quien lo pide. Espera el resultado para mostrar si salió o el error.
export const enviarPrueba = asyncHandler(async (req, res) => {
  const mail = await encolarMail(
    { tipo: 'prueba', destinatario: req.usuario.email, ...mailPrueba({ nombre: req.usuario.nombre }) },
    { esperar: true },
  );
  res.json({ estado: mail.estado, error: mail.error, destinatario: mail.destinatario, ...estadoConfiguracion() });
});

export const reintentarMail = asyncHandler(async (req, res) => {
  const mail = await Mail.findByPk(req.params.id);
  if (!mail) throw httpError('Mail no encontrado.', 404);
  if (mail.estado === 'enviado') throw httpError('Ese mail ya se envió.');
  await enviarRegistro(mail);
  res.json({ estado: mail.estado, error: mail.error });
});
