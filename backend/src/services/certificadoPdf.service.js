import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import PDFDocument from 'pdfkit';
import { rutaDeClave } from '../utils/archivos.js';
import { duracionTotal, fechaTexto, textoDuracion, textoPeriodo } from '../utils/certificado.js';

// Certificado en PDF: A4 horizontal, con los colores, la tipografía (Lato) y el logo del CCIRR.

const ASSETS = fileURLToPath(new URL('../../assets/', import.meta.url));
const FUENTES = {
  normal: `${ASSETS}fuentes/Lato-Regular.ttf`,
  negrita: `${ASSETS}fuentes/Lato-Bold.ttf`,
  black: `${ASSETS}fuentes/Lato-Black.ttf`,
  italica: `${ASSETS}fuentes/Lato-Italic.ttf`,
};
const LOGO_CCIRR = `${ASSETS}logo-ccirr.png`;

const VERDE_OSCURO = '#00523F';
const VERDE = '#008767';
const VERDE_CLARO = '#00BD91';
const TEXTO = '#363636';
const GRIS = '#6B6B6B';

// Imagen guardada en el volumen (firma o logo). Si no existe el archivo, se omite sin romper el certificado.
const imagenGuardada = (clave) => {
  if (!clave) return null;
  try {
    const ruta = rutaDeClave(clave);
    return fs.existsSync(ruta) ? ruta : null;
  } catch {
    return null;
  }
};

/**
 * Escribe el certificado en `destino` (un stream: la respuesta HTTP o un archivo).
 * datos: { nombre, apellido, dni, codigo, emitidoAt, capacitacion, clases, firmantes, logos, urlValidacion }
 */
export const generarCertificadoPdf = (datos, destino) => {
  const doc = new PDFDocument({
    size: 'A4',
    layout: 'landscape',
    margin: 0,
    info: {
      Title: `Certificado - ${datos.capacitacion.nombre}`,
      Author: 'Centro Comercial e Industrial de Rafaela y la Región',
    },
  });
  for (const [nombre, ruta] of Object.entries(FUENTES)) doc.registerFont(nombre, ruta);
  doc.pipe(destino);

  const ancho = doc.page.width; // 841.89
  const alto = doc.page.height; // 595.28
  const margen = 56;
  const util = ancho - margen * 2;

  // Marco: franja verde a la izquierda y línea fina alrededor
  doc.rect(0, 0, 14, alto).fill(VERDE_OSCURO);
  doc.rect(14, 0, 4, alto).fill(VERDE_CLARO);
  doc
    .lineWidth(0.75)
    .strokeColor(VERDE_CLARO)
    .rect(32, 22, ancho - 54, alto - 44)
    .stroke();

  // Logos: el del CCIRR y los adicionales, centrados
  const logos = [LOGO_CCIRR, ...datos.logos.map((l) => imagenGuardada(l.imagen)).filter(Boolean)];
  const altoLogo = 66;
  const anchoLogo = 120;
  const separacion = 28;
  const totalLogos = logos.length * anchoLogo + (logos.length - 1) * separacion;
  logos.forEach((ruta, i) => {
    const x = (ancho - totalLogos) / 2 + i * (anchoLogo + separacion);
    try {
      doc.image(ruta, x, 44, { fit: [anchoLogo, altoLogo], align: 'center', valign: 'center' });
    } catch {
      // imagen dañada: se omite
    }
  });

  // Título
  doc
    .font('black')
    .fontSize(34)
    .fillColor(VERDE_OSCURO)
    .text('CERTIFICADO', margen, 132, { width: util, align: 'center', characterSpacing: 6 });
  doc.font('normal').fontSize(13).fillColor(GRIS).text('de asistencia', margen, 172, { width: util, align: 'center' });

  // Persona
  doc
    .font('normal')
    .fontSize(14)
    .fillColor(TEXTO)
    .text('Se certifica que', margen, 210, { width: util, align: 'center' });
  doc
    .font('negrita')
    .fontSize(30)
    .fillColor(VERDE)
    .text(`${datos.nombre} ${datos.apellido}`, margen, 232, { width: util, align: 'center' });
  let y = 274;
  if (datos.dni) {
    doc
      .font('normal')
      .fontSize(12)
      .fillColor(GRIS)
      .text(`DNI ${Number(datos.dni).toLocaleString('es-AR')}`, margen, y, { width: util, align: 'center' });
    y += 22;
  } else {
    y += 8;
  }

  // Detalle de la capacitación: el nombre destacado y, debajo, disertantes, duración y fechas
  const duracion = textoDuracion(duracionTotal(datos.clases));
  const anchoTexto = 600;
  const xTexto = (ancho - anchoTexto) / 2;
  doc
    .font('normal')
    .fontSize(13.5)
    .fillColor(TEXTO)
    .text('asistió a la capacitación', xTexto, y + 6, { width: anchoTexto, align: 'center' });
  doc
    .font('negrita')
    .fontSize(19)
    .fillColor(VERDE_OSCURO)
    .text(datos.capacitacion.nombre, xTexto, doc.y + 4, { width: anchoTexto, align: 'center' });
  const detalle = [
    datos.capacitacion.disertantes
      ? `dictada por ${datos.capacitacion.disertantes.trim().replace(/\s*\n\s*/g, ', ')}`
      : '',
    duracion ? `con una duración de ${duracion}` : '',
    `realizada ${textoPeriodo(datos.clases)}`,
  ]
    .filter(Boolean)
    .join(', ');
  doc
    .font('normal')
    .fontSize(13)
    .fillColor(TEXTO)
    .text(`${detalle.charAt(0).toUpperCase()}${detalle.slice(1)}.`, xTexto, doc.y + 6, {
      width: anchoTexto,
      align: 'center',
      lineGap: 3,
    });

  // Firmas
  const firmantes = datos.firmantes.slice(0, 4);
  const anchoFirma = 175;
  const sepFirma = 34;
  const totalFirmas = firmantes.length * anchoFirma + (firmantes.length - 1) * sepFirma;
  const lineaY = 478;
  firmantes.forEach((f, i) => {
    const x = (ancho - totalFirmas) / 2 + i * (anchoFirma + sepFirma);
    const firma = imagenGuardada(f.imagen);
    if (firma) {
      try {
        doc.image(firma, x + 20, lineaY - 64, { fit: [anchoFirma - 40, 60], align: 'center', valign: 'bottom' });
      } catch {
        // imagen dañada: queda la línea
      }
    }
    doc
      .lineWidth(0.75)
      .strokeColor(GRIS)
      .moveTo(x, lineaY)
      .lineTo(x + anchoFirma, lineaY)
      .stroke();
    doc
      .font('negrita')
      .fontSize(11)
      .fillColor(TEXTO)
      .text(f.nombre, x, lineaY + 6, { width: anchoFirma, align: 'center' });
    doc
      .font('normal')
      .fontSize(9.5)
      .fillColor(GRIS)
      .text(f.cargo, x, lineaY + 21, { width: anchoFirma, align: 'center' });
  });

  // Pie: lugar y fecha de emisión, y código de validación
  const emitido = datos.emitidoAt ? new Date(datos.emitidoAt) : new Date();
  const fechaEmision = emitido.toLocaleDateString('en-CA', { timeZone: 'America/Argentina/Buenos_Aires' });
  doc
    .font('normal')
    .fontSize(9)
    .fillColor(GRIS)
    .text(`Rafaela, ${fechaTexto(fechaEmision)}`, margen, alto - 52, { width: util / 2 });
  doc.text(`Código de validación: ${datos.codigo}`, margen + util / 2, alto - 58, { width: util / 2, align: 'right' });
  doc.fillColor(VERDE).text(datos.urlValidacion, margen + util / 2, alto - 46, {
    width: util / 2,
    align: 'right',
    link: datos.urlValidacion,
  });

  doc.end();
  return doc;
};
