import { escapar, fechaLarga, hora, inicioDeClase, modalidad, pesos, usaLink } from './formato.js';

// Plantillas de los mails. Cada una devuelve { asunto, html, texto }.
// El HTML usa tablas y estilos en línea porque es lo único que todos los programas de correo muestran bien.

const VERDE = '#00523F';
const VERDE_CLARO = '#00BD91';
const TEXTO = '#363636';

const parrafo = (contenido) =>
  `<p style="margin:0 0 16px;font-size:16px;line-height:1.5;color:${TEXTO};">${contenido}</p>`;

const boton = (texto, url) =>
  `<p style="margin:8px 0 24px;"><a href="${escapar(url)}" style="display:inline-block;padding:12px 24px;background:#008767;color:#ffffff;font-weight:bold;text-decoration:none;border-radius:6px;">${escapar(texto)}</a></p>`;

const recuadro = (contenido) =>
  `<div style="margin:0 0 20px;padding:14px 16px;background:#F3F6F5;border-left:4px solid ${VERDE_CLARO};border-radius:4px;font-size:15px;line-height:1.5;color:${TEXTO};">${contenido}</div>`;

const base = ({ titulo, cuerpo }) => `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapar(titulo)}</title></head>
<body style="margin:0;padding:0;background:#EEF1F0;font-family:Lato,Arial,Helvetica,sans-serif;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#EEF1F0;padding:24px 12px;"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:8px;overflow:hidden;">
<tr><td style="background:${VERDE};border-bottom:4px solid ${VERDE_CLARO};padding:20px 28px;">
<span style="font-size:22px;font-weight:900;color:#ffffff;">CCIRR</span>
<span style="font-size:15px;color:${VERDE_CLARO};padding-left:8px;">Capacitaciones</span></td></tr>
<tr><td style="padding:28px;">
<h1 style="margin:0 0 20px;font-size:22px;line-height:1.3;color:${VERDE};">${escapar(titulo)}</h1>
${cuerpo}
</td></tr>
<tr><td style="padding:18px 28px;background:#F3F6F5;font-size:13px;line-height:1.5;color:#5f5f5f;">
Centro Comercial e Industrial de Rafaela y la Región.<br>Si tenés alguna consulta, respondé este mail.</td></tr>
</table></td></tr></table></body></html>`;

// Lista de clases (con el link virtual solo si la persona ya está habilitada)
const clasesHtml = (clases, { conLink }) => {
  const filas = clases
    .map((c, i) => {
      const titulo = clases.length > 1 ? `Clase ${i + 1}: ` : '';
      const horario = `${hora(c.horaInicio)}${c.horaFin ? ` a ${hora(c.horaFin)}` : ''}`;
      const lugar = c.lugar && c.modalidad !== 'virtual' ? ` · ${escapar(c.lugar)}` : '';
      const link =
        conLink && usaLink(c.modalidad) && c.linkVirtual
          ? `<br>Link de acceso: <a href="${escapar(c.linkVirtual)}" style="color:#008767;">${escapar(c.linkVirtual)}</a>`
          : '';
      const tema = c.tema ? `<br><span style="color:#5f5f5f;">${escapar(c.tema)}</span>` : '';
      return `<div style="margin:0 0 10px;"><strong>${titulo}${escapar(fechaLarga(c.fecha))}</strong><br>${horario} · ${modalidad(c.modalidad)}${lugar}${tema}${link}</div>`;
    })
    .join('');
  return recuadro(filas);
};

const clasesTexto = (clases, { conLink }) =>
  clases
    .map((c, i) => {
      const titulo = clases.length > 1 ? `Clase ${i + 1}: ` : '';
      const lugar = c.lugar && c.modalidad !== 'virtual' ? ` - ${c.lugar}` : '';
      const link = conLink && usaLink(c.modalidad) && c.linkVirtual ? `\n  Link de acceso: ${c.linkVirtual}` : '';
      return `- ${titulo}${fechaLarga(c.fecha)}, ${hora(c.horaInicio)}${c.horaFin ? ` a ${hora(c.horaFin)}` : ''} (${modalidad(c.modalidad)}${lugar})${link}`;
    })
    .join('\n');

const tieneVirtual = (clases) => clases.some((c) => usaLink(c.modalidad));

// Acceso a "Mi inscripción" (estado, clases, material y certificado)
const botonPersonal = (url) => (url ? boton('Ver mi inscripción', url) : '');
const textoPersonal = (url) => (url ? `Tu inscripción, el material y el certificado: ${url}` : '');

// ---------- Inscripción ----------

// Aviso de recordatorio: solo si queda alguna clase que empiece en más de 24 horas
// (los recordatorios salen 24 horas antes; si falta menos, ya no se manda)
const avisoRecordatorio = (clases, ahora) => {
  const limite = ahora.getTime() + 24 * 60 * 60 * 1000;
  if (!clases.some((c) => inicioDeClase(c).getTime() > limite)) return '';
  return clases.length > 1
    ? 'Antes de cada clase te vamos a mandar un recordatorio.'
    : 'Antes del evento te vamos a mandar un recordatorio.';
};

export const mailInscripcion = ({ inscripcion, capacitacion, clases, habilitada, urlPersonal, ahora = new Date() }) => {
  const asunto = `Inscripción: ${capacitacion.nombre}`;
  const pagoPendiente = inscripcion.estadoPago === 'pendiente';
  const conComprobante = Boolean(inscripcion.comprobantePagoUrl);

  let pagoHtml = '';
  let pagoTexto = '';
  if (pagoPendiente && conComprobante) {
    pagoHtml = parrafo(
      `Recibimos tu comprobante de pago por <strong>${pesos(inscripcion.monto)}</strong>. Te vamos a avisar cuando lo confirmemos.`,
    );
    pagoTexto = `Recibimos tu comprobante de pago por ${pesos(inscripcion.monto)}. Te vamos a avisar cuando lo confirmemos.`;
  } else if (pagoPendiente) {
    pagoHtml =
      parrafo(
        `Tu pago de <strong>${pesos(inscripcion.monto)}</strong> está pendiente. Para completar la inscripción, respondé este mail con el comprobante.`,
      ) +
      (capacitacion.instruccionesPago ? recuadro(escapar(capacitacion.instruccionesPago).replace(/\n/g, '<br>')) : '');
    pagoTexto = `Tu pago de ${pesos(inscripcion.monto)} está pendiente. Para completar la inscripción, respondé este mail con el comprobante.${capacitacion.instruccionesPago ? `\n\n${capacitacion.instruccionesPago}` : ''}`;
  }

  const recordatorio = avisoRecordatorio(clases, ahora);
  const avisoLink =
    !habilitada && tieneVirtual(clases)
      ? 'El link de acceso a las clases virtuales te llega cuando confirmemos el pago.'
      : '';

  const html = base({
    titulo: `¡Hola, ${inscripcion.nombre}! Tu inscripción está registrada`,
    cuerpo:
      parrafo(`Te inscribiste en <strong>${escapar(capacitacion.nombre)}</strong>.`) +
      clasesHtml(clases, { conLink: habilitada }) +
      pagoHtml +
      (avisoLink ? parrafo(avisoLink) : '') +
      (recordatorio ? parrafo(recordatorio) : '') +
      botonPersonal(urlPersonal),
  });
  const texto = [
    `¡Hola, ${inscripcion.nombre}! Tu inscripción está registrada.`,
    `Te inscribiste en ${capacitacion.nombre}.`,
    clasesTexto(clases, { conLink: habilitada }),
    pagoTexto,
    avisoLink,
    recordatorio,
    textoPersonal(urlPersonal),
  ]
    .filter(Boolean)
    .join('\n\n');
  return { asunto, html, texto };
};

// ---------- Pago ----------

export const mailPagoConfirmado = ({ inscripcion, capacitacion, clases, urlPersonal }) => {
  const asunto = `Pago confirmado: ${capacitacion.nombre}`;
  const conLink = tieneVirtual(clases);
  const html = base({
    titulo: `Confirmamos tu pago, ${inscripcion.nombre}`,
    cuerpo:
      parrafo(
        `Recibimos tu pago de <strong>${pesos(inscripcion.monto)}</strong> para <strong>${escapar(capacitacion.nombre)}</strong>. Tu inscripción está completa.`,
      ) +
      (conLink ? parrafo('Acá tenés los datos de cada clase, con el link de acceso a las virtuales:') : '') +
      clasesHtml(clases, { conLink: true }) +
      botonPersonal(urlPersonal),
  });
  const texto = [
    `Confirmamos tu pago, ${inscripcion.nombre}.`,
    `Recibimos tu pago de ${pesos(inscripcion.monto)} para ${capacitacion.nombre}. Tu inscripción está completa.`,
    clasesTexto(clases, { conLink: true }),
    textoPersonal(urlPersonal),
  ]
    .filter(Boolean)
    .join('\n\n');
  return { asunto, html, texto };
};

export const mailPagoRechazado = ({ inscripcion, capacitacion, urlPersonal }) => {
  const asunto = `Revisá tu pago: ${capacitacion.nombre}`;
  const motivo = inscripcion.motivoRechazo;
  const html = base({
    titulo: `${inscripcion.nombre}, no pudimos confirmar tu pago`,
    cuerpo:
      parrafo(
        `Revisamos el comprobante de tu inscripción a <strong>${escapar(capacitacion.nombre)}</strong> y no pudimos confirmarlo.`,
      ) +
      (motivo ? recuadro(`<strong>Motivo:</strong> ${escapar(motivo)}`) : '') +
      parrafo(
        `Para completar la inscripción, respondé este mail con un comprobante válido por <strong>${pesos(inscripcion.monto)}</strong>.`,
      ) +
      (capacitacion.instruccionesPago ? recuadro(escapar(capacitacion.instruccionesPago).replace(/\n/g, '<br>')) : '') +
      botonPersonal(urlPersonal),
  });
  const texto = [
    `${inscripcion.nombre}, no pudimos confirmar tu pago.`,
    `Revisamos el comprobante de tu inscripción a ${capacitacion.nombre} y no pudimos confirmarlo.`,
    motivo ? `Motivo: ${motivo}` : '',
    `Para completar la inscripción, respondé este mail con un comprobante válido por ${pesos(inscripcion.monto)}.`,
    capacitacion.instruccionesPago || '',
    textoPersonal(urlPersonal),
  ]
    .filter(Boolean)
    .join('\n\n');
  return { asunto, html, texto };
};

// ---------- Recordatorio ----------

export const mailRecordatorio = ({ inscripcion, capacitacion, clase, numero, total, habilitada, urlPersonal }) => {
  const cual = total > 1 ? `la clase ${numero} de ` : '';
  const asunto = `Recordatorio: ${total > 1 ? `clase ${numero} de ` : ''}${capacitacion.nombre}`;
  const pendiente = inscripcion.estadoPago === 'pendiente';
  const avisoPago = pendiente
    ? 'Tu pago todavía figura pendiente. Si ya pagaste, respondé este mail con el comprobante.'
    : '';
  const html = base({
    titulo: `${inscripcion.nombre}, te esperamos`,
    cuerpo:
      parrafo(`Te recordamos ${cual}<strong>${escapar(capacitacion.nombre)}</strong>:`) +
      clasesHtml([clase], { conLink: habilitada }) +
      (avisoPago ? parrafo(avisoPago) : '') +
      botonPersonal(urlPersonal),
  });
  const texto = [
    `${inscripcion.nombre}, te esperamos.`,
    `Te recordamos ${cual}${capacitacion.nombre}:`,
    clasesTexto([clase], { conLink: habilitada }),
    avisoPago,
    textoPersonal(urlPersonal),
  ]
    .filter(Boolean)
    .join('\n\n');
  return { asunto, html, texto };
};

// ---------- Material ----------

export const mailMaterial = ({ inscripcion, capacitacion, materiales, urlPersonal }) => {
  const asunto = `Material disponible: ${capacitacion.nombre}`;
  const lista = materiales.map((m) => `<li style="margin:0 0 6px;">${escapar(m.titulo)}</li>`).join('');
  const html = base({
    titulo: `${inscripcion.nombre}, ya tenés el material`,
    cuerpo:
      parrafo(`Ya está disponible el material de <strong>${escapar(capacitacion.nombre)}</strong>:`) +
      `<ul style="margin:0 0 20px;padding-left:20px;font-size:16px;line-height:1.5;color:${TEXTO};">${lista}</ul>` +
      boton('Ver y descargar el material', urlPersonal),
  });
  const texto = [
    `${inscripcion.nombre}, ya tenés el material.`,
    `Ya está disponible el material de ${capacitacion.nombre}:`,
    materiales.map((m) => `- ${m.titulo}`).join('\n'),
    `Para verlo y descargarlo: ${urlPersonal}`,
  ].join('\n\n');
  return { asunto, html, texto };
};

// ---------- Certificado ----------

export const mailCertificado = ({ inscripcion, capacitacion, urlPersonal }) => {
  const asunto = `Tu certificado: ${capacitacion.nombre}`;
  const html = base({
    titulo: `${inscripcion.nombre}, ya está tu certificado`,
    cuerpo:
      parrafo(
        `Gracias por participar de <strong>${escapar(capacitacion.nombre)}</strong>. Ya podés descargar tu certificado de asistencia.`,
      ) +
      boton('Descargar mi certificado', urlPersonal) +
      parrafo(
        `<span style="color:#5f5f5f;font-size:14px;">Código de validación: <strong>${escapar(inscripcion.codigoCertificado)}</strong>. Con ese código, cualquier persona puede comprobar que el certificado es auténtico.</span>`,
      ),
  });
  const texto = [
    `${inscripcion.nombre}, ya está tu certificado.`,
    `Gracias por participar de ${capacitacion.nombre}. Ya podés descargar tu certificado de asistencia: ${urlPersonal}`,
    `Código de validación: ${inscripcion.codigoCertificado}`,
  ].join('\n\n');
  return { asunto, html, texto };
};

// ---------- Acceso de empresas ----------

export const mailAccesoEmpresa = ({ empresa, url }) => {
  const asunto = 'Acceso a las capacitaciones de tu equipo';
  const html = base({
    titulo: `Acceso para ${empresa.nombre}`,
    cuerpo:
      parrafo(
        'Desde este link podés ver las capacitaciones del CCIRR en las que participa tu equipo, su asistencia y descargar sus certificados.',
      ) +
      boton('Ver las capacitaciones de mi equipo', url) +
      parrafo(
        '<span style="color:#5f5f5f;font-size:14px;">El link es personal de la empresa: no lo compartas fuera de ella. Si dejás de necesitarlo o cambia la persona de contacto, pedinos que lo renovemos.</span>',
      ),
  });
  const texto = [
    `Acceso para ${empresa.nombre}.`,
    `Desde este link podés ver las capacitaciones del CCIRR en las que participa tu equipo, su asistencia y descargar sus certificados: ${url}`,
    'El link es personal de la empresa: no lo compartas fuera de ella.',
  ].join('\n\n');
  return { asunto, html, texto };
};

// ---------- Usuarios ----------

export const mailUsuario = ({ nombre, email, passwordTemporal, urlIngreso, motivo }) => {
  const nuevo = motivo === 'alta';
  const asunto = nuevo ? 'Tu acceso a la plataforma de capacitaciones' : 'Tu nueva contraseña temporal';
  const intro = nuevo
    ? 'Te dimos acceso a la administración de la plataforma de capacitaciones del CCIRR.'
    : 'Se restableció tu contraseña de la plataforma de capacitaciones del CCIRR.';
  const html = base({
    titulo: `Hola, ${nombre}`,
    cuerpo:
      parrafo(intro) +
      recuadro(
        `<strong>Mail:</strong> ${escapar(email)}<br><strong>Contraseña temporal:</strong> <span style="font-family:monospace;font-size:17px;">${escapar(passwordTemporal)}</span>`,
      ) +
      boton('Ingresar', urlIngreso) +
      parrafo('Al ingresar te va a pedir que elijas una contraseña propia.'),
  });
  const texto = `Hola, ${nombre}.\n\n${intro}\n\nMail: ${email}\nContraseña temporal: ${passwordTemporal}\n\nIngresá en ${urlIngreso}\nAl ingresar te va a pedir que elijas una contraseña propia.`;
  return { asunto, html, texto };
};

export const mailPrueba = ({ nombre }) => {
  const asunto = 'Mail de prueba de la plataforma de capacitaciones';
  const html = base({
    titulo: `Hola, ${nombre}`,
    cuerpo: parrafo('Si estás leyendo esto, la plataforma ya puede enviar mails. ¡Todo listo!'),
  });
  return { asunto, html, texto: `Hola, ${nombre}.\n\nSi estás leyendo esto, la plataforma ya puede enviar mails.` };
};
