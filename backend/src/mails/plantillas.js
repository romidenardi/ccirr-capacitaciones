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

// ---------- Grupos ----------
// grupo: { cantidad, soyResponsable, responsable: 'Nombre Apellido', total, nombres: ['Ana Ríos', …] } o null

// Monto que ve cada persona: quien completó el formulario, el total del grupo; el resto, el suyo
const montoVisible = (inscripcion, grupo) => (grupo?.soyResponsable ? grupo.total : inscripcion.monto);
// Integrante del grupo que no completó el formulario: el pago lo gestiona otra persona
const pagaOtro = (grupo) => Boolean(grupo) && !grupo.soyResponsable;
const personas = (n) => `${n} ${n === 1 ? 'persona' : 'personas'}`;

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

export const mailInscripcion = ({
  inscripcion,
  capacitacion,
  clases,
  habilitada,
  urlPersonal,
  grupo = null,
  ahora = new Date(),
}) => {
  const asunto = `Inscripción: ${capacitacion.nombre}`;
  const pagoPendiente = inscripcion.estadoPago === 'pendiente';
  const conComprobante = Boolean(inscripcion.comprobantePagoUrl);

  const monto = montoVisible(inscripcion, grupo);
  const porGrupo = grupo?.soyResponsable ? ` (${personas(grupo.cantidad)})` : '';

  let pagoHtml = '';
  let pagoTexto = '';
  if (pagaOtro(grupo)) {
    // El pago lo gestiona quien completó el formulario: acá no van montos ni datos para pagar
  } else if (pagoPendiente && conComprobante) {
    pagoHtml = parrafo(
      `Recibimos tu comprobante de pago por <strong>${pesos(monto)}</strong>${porGrupo}. Te vamos a avisar cuando lo confirmemos.`,
    );
    pagoTexto = `Recibimos tu comprobante de pago por ${pesos(monto)}${porGrupo}. Te vamos a avisar cuando lo confirmemos.`;
  } else if (pagoPendiente) {
    pagoHtml =
      parrafo(
        `Tu pago de <strong>${pesos(monto)}</strong>${porGrupo} está pendiente. Para completar la inscripción, respondé este mail con el comprobante.`,
      ) +
      (capacitacion.instruccionesPago ? recuadro(escapar(capacitacion.instruccionesPago).replace(/\n/g, '<br>')) : '');
    pagoTexto = `Tu pago de ${pesos(monto)}${porGrupo} está pendiente. Para completar la inscripción, respondé este mail con el comprobante.${capacitacion.instruccionesPago ? `\n\n${capacitacion.instruccionesPago}` : ''}`;
  }

  // Quién y cómo se inscribió
  let intro = `Te inscribiste en ${capacitacion.nombre}.`;
  let introHtml = `Te inscribiste en <strong>${escapar(capacitacion.nombre)}</strong>.`;
  if (grupo?.soyResponsable) {
    const lista = grupo.nombres.join(', ');
    intro = `Inscribiste a ${personas(grupo.cantidad)} en ${capacitacion.nombre}: ${lista}. Cada persona recibe su propio mail de confirmación.`;
    introHtml = `Inscribiste a ${personas(grupo.cantidad)} en <strong>${escapar(capacitacion.nombre)}</strong>: ${escapar(lista)}. Cada persona recibe su propio mail de confirmación.`;
  } else if (grupo) {
    const pago = pagoPendiente ? ' El pago lo gestiona esa persona.' : '';
    intro = `${grupo.responsable} te inscribió en ${capacitacion.nombre}.${pago}`;
    introHtml = `${escapar(grupo.responsable)} te inscribió en <strong>${escapar(capacitacion.nombre)}</strong>.${pago}`;
  }

  const recordatorio = avisoRecordatorio(clases, ahora);
  const avisoLink =
    !habilitada && tieneVirtual(clases)
      ? 'El link de acceso a las clases virtuales te llega cuando confirmemos el pago.'
      : '';

  const html = base({
    titulo: `¡Hola, ${inscripcion.nombre}! Tu inscripción está registrada`,
    cuerpo:
      parrafo(introHtml) +
      clasesHtml(clases, { conLink: habilitada }) +
      pagoHtml +
      (avisoLink ? parrafo(avisoLink) : '') +
      (recordatorio ? parrafo(recordatorio) : '') +
      botonPersonal(urlPersonal),
  });
  const texto = [
    `¡Hola, ${inscripcion.nombre}! Tu inscripción está registrada.`,
    intro,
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

export const mailPagoConfirmado = ({ inscripcion, capacitacion, clases, urlPersonal, grupo = null }) => {
  const asunto = `Pago confirmado: ${capacitacion.nombre}`;
  const conLink = tieneVirtual(clases);
  const recibido = pagaOtro(grupo)
    ? `Se confirmó el pago de tu inscripción a ${capacitacion.nombre}. Tu inscripción está completa.`
    : `Recibimos tu pago de ${pesos(montoVisible(inscripcion, grupo))}${grupo ? ` (${personas(grupo.cantidad)})` : ''} para ${capacitacion.nombre}. ${grupo ? 'Las inscripciones están completas.' : 'Tu inscripción está completa.'}`;
  const html = base({
    titulo: pagaOtro(grupo)
      ? `${inscripcion.nombre}, tu inscripción está completa`
      : `Confirmamos tu pago, ${inscripcion.nombre}`,
    cuerpo:
      parrafo(escapar(recibido)) +
      (conLink ? parrafo('Acá tenés los datos de cada clase, con el link de acceso a las virtuales:') : '') +
      clasesHtml(clases, { conLink: true }) +
      botonPersonal(urlPersonal),
  });
  const texto = [
    `Confirmamos tu pago, ${inscripcion.nombre}.`,
    recibido,
    clasesTexto(clases, { conLink: true }),
    textoPersonal(urlPersonal),
  ]
    .filter(Boolean)
    .join('\n\n');
  return { asunto, html, texto };
};

export const mailPagoRechazado = ({ inscripcion, capacitacion, urlPersonal, grupo = null }) => {
  const monto = montoVisible(inscripcion, grupo);
  const porGrupo = grupo ? ` (${personas(grupo.cantidad)})` : '';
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
        `Para completar la inscripción, respondé este mail con un comprobante válido por <strong>${pesos(monto)}</strong>${porGrupo}.`,
      ) +
      (capacitacion.instruccionesPago ? recuadro(escapar(capacitacion.instruccionesPago).replace(/\n/g, '<br>')) : '') +
      botonPersonal(urlPersonal),
  });
  const texto = [
    `${inscripcion.nombre}, no pudimos confirmar tu pago.`,
    `Revisamos el comprobante de tu inscripción a ${capacitacion.nombre} y no pudimos confirmarlo.`,
    motivo ? `Motivo: ${motivo}` : '',
    `Para completar la inscripción, respondé este mail con un comprobante válido por ${pesos(monto)}${porGrupo}.`,
    capacitacion.instruccionesPago || '',
    textoPersonal(urlPersonal),
  ]
    .filter(Boolean)
    .join('\n\n');
  return { asunto, html, texto };
};

// ---------- Recordatorio ----------

export const mailRecordatorio = ({
  inscripcion,
  capacitacion,
  clase,
  numero,
  total,
  habilitada,
  urlPersonal,
  grupo = null,
}) => {
  const cual = total > 1 ? `la clase ${numero} de ` : '';
  const asunto = `Recordatorio: ${total > 1 ? `clase ${numero} de ` : ''}${capacitacion.nombre}`;
  const pendiente = inscripcion.estadoPago === 'pendiente' && !pagaOtro(grupo);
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

// ---------- Recuperar "Mi inscripción" ----------

// inscripciones: [{ capacitacion, desde (fecha de la primera clase o null), cancelada, url }], las más recientes primero
export const mailLinksInscripcion = ({ nombre, inscripciones }) => {
  const asunto = 'Tus inscripciones en capacitaciones del CCIRR';
  const una = inscripciones.length === 1;
  const detalle = (i) =>
    [i.desde ? fechaLarga(i.desde) : '', i.cancelada ? 'cancelada' : ''].filter(Boolean).join(' · ');
  const lista = inscripciones
    .map(
      (i) =>
        `<div style="margin:0 0 14px;padding:12px 14px;background:#F3F6F5;border-radius:6px;"><strong>${escapar(i.capacitacion)}</strong>${detalle(i) ? `<br><span style="color:#5f5f5f;font-size:14px;">${escapar(detalle(i))}</span>` : ''}<br><a href="${escapar(i.url)}" style="color:#008767;font-weight:bold;">Ver mi inscripción</a></div>`,
    )
    .join('');
  const html = base({
    titulo: `Hola, ${nombre}`,
    cuerpo:
      parrafo(
        una
          ? 'Pediste el link de tu inscripción. Desde ahí ves los datos de la capacitación, el material y tu certificado.'
          : 'Pediste los links de tus inscripciones. Desde cada uno ves los datos de la capacitación, el material y tu certificado.',
      ) +
      lista +
      parrafo(
        '<span style="color:#5f5f5f;font-size:14px;">Si no lo pediste vos, ignorá este mail: los links son personales y nadie más los recibió.</span>',
      ),
  });
  const texto = [
    `Hola, ${nombre}.`,
    una ? 'Pediste el link de tu inscripción:' : 'Pediste los links de tus inscripciones:',
    inscripciones.map((i) => `- ${i.capacitacion}${detalle(i) ? ` (${detalle(i)})` : ''}: ${i.url}`).join('\n'),
    'Si no lo pediste vos, ignorá este mail.',
  ].join('\n\n');
  return { asunto, html, texto };
};

// ---------- Usuarios ----------

export const mailUsuario = ({ nombre, email, passwordTemporal, urlIngreso, motivo, rol = 'administrador' }) => {
  const nuevo = motivo === 'alta';
  const asunto = nuevo ? 'Tu acceso a la plataforma de capacitaciones' : 'Tu nueva contraseña temporal';
  const intro = nuevo
    ? rol === 'docente'
      ? 'Te dimos acceso como docente a la plataforma de capacitaciones del CCIRR: vas a poder cargar el material y marcar la asistencia de las capacitaciones que tengas asignadas.'
      : 'Te dimos acceso a la administración de la plataforma de capacitaciones del CCIRR.'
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

// ---------- Encuesta ----------

export const mailEncuesta = ({ inscripcion, capacitacion, cantidad, requerida, urlEncuesta }) => {
  const asunto = `Encuesta: ${capacitacion.nombre}`;
  const preguntas = `${cantidad} ${cantidad === 1 ? 'pregunta' : 'preguntas'}`;
  const aviso = requerida ? 'Responderla es necesario para recibir tu certificado.' : '';
  const html = base({
    titulo: `${inscripcion.nombre}, contanos qué te pareció`,
    cuerpo:
      parrafo(
        `Gracias por participar de <strong>${escapar(capacitacion.nombre)}</strong>. Queremos saber tu opinión para seguir mejorando: son ${preguntas} y las respuestas son anónimas.`,
      ) +
      (aviso ? parrafo(`<strong>${aviso}</strong>`) : '') +
      boton('Responder la encuesta', urlEncuesta),
  });
  const texto = [
    `${inscripcion.nombre}, contanos qué te pareció.`,
    `Gracias por participar de ${capacitacion.nombre}. Queremos saber tu opinión para seguir mejorando: son ${preguntas} y las respuestas son anónimas.`,
    aviso,
    `Para responder: ${urlEncuesta}`,
  ]
    .filter(Boolean)
    .join('\n\n');
  return { asunto, html, texto };
};
