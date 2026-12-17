import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import PDFDocument from 'pdfkit';
import { rutaDeClave } from '../utils/archivos.js';
import {
  duracionTotal,
  fechaTexto,
  textoDiasDelMes,
  textoDuracion,
  textoModalidad,
  textoPeriodo,
} from '../utils/certificado.js';

// Certificado en PDF, A4 horizontal. Tres modelos:
// - general: el del CCIRR (colores, tipografía Lato y logo del CCIRR, más logos adicionales)
// - unraf: capacitaciones con la Universidad Nacional de Rafaela (copia el formato que usa la UNRaf)
// - came: capacitaciones de CAME (copia el formato que usa CAME)
// Los tres llevan los firmantes elegidos en la capacitación y el código de validación.

const ASSETS = fileURLToPath(new URL('../../assets/', import.meta.url));
const FUENTES = {
  normal: `${ASSETS}fuentes/Lato-Regular.ttf`,
  negrita: `${ASSETS}fuentes/Lato-Bold.ttf`,
  black: `${ASSETS}fuentes/Lato-Black.ttf`,
  italica: `${ASSETS}fuentes/Lato-Italic.ttf`,
  // Carlito: misma forma y medidas que Calibri, la letra del modelo CAME (Calibri no se puede distribuir)
  calibri: `${ASSETS}fuentes/Carlito-Regular.ttf`,
  'calibri-negrita': `${ASSETS}fuentes/Carlito-Bold.ttf`,
  'calibri-italica': `${ASSETS}fuentes/Carlito-Italic.ttf`,
  'calibri-negrita-italica': `${ASSETS}fuentes/Carlito-BoldItalic.ttf`,
};
const LOGO_CCIRR = `${ASSETS}logo-ccirr.png`;
const LOGO_UNRAF = `${ASSETS}logo-unraf.png`;
const LOGO_CAME = `${ASSETS}logo-came.png`;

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

// Fecha de emisión en la zona horaria de Argentina ("2026-11-25")
const fechaEmision = (datos) =>
  (datos.emitidoAt ? new Date(datos.emitidoAt) : new Date()).toLocaleDateString('en-CA', {
    timeZone: 'America/Argentina/Buenos_Aires',
  });

const dibujarImagen = (doc, ruta, x, y, opciones) => {
  try {
    doc.image(ruta, x, y, opciones);
  } catch {
    // imagen dañada: se omite
  }
};

// ---------- Modelo general (CCIRR) ----------

const dibujarGeneral = (doc, datos) => {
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
  doc
    .font('normal')
    .fontSize(9)
    .fillColor(GRIS)
    .text(`Rafaela, ${fechaTexto(fechaEmision(datos))}`, margen, alto - 52, { width: util / 2 });
  doc.text(`Código de validación: ${datos.codigo}`, margen + util / 2, alto - 58, { width: util / 2, align: 'right' });
  doc.fillColor(VERDE).text(datos.urlValidacion, margen + util / 2, alto - 46, {
    width: util / 2,
    align: 'right',
    link: datos.urlValidacion,
  });
};

// ---------- Partes comunes de los modelos UNRaf y CAME ----------

// Firmas como en esos modelos: la imagen de la firma, debajo el nombre y el cargo, sin línea.
// Las columnas se reparten a lo ancho (hasta 3 firmantes).
// Centro de cada columna de firma, como proporción del ancho (con dos, como en los modelos originales)
const CENTROS_FIRMAS = { 1: [0.5], 2: [0.25, 0.67], 3: [0.2, 0.5, 0.8] };

const firmasInstitucionales = (doc, firmantes, { y, fuenteNombre, fuenteCargo, tamano, separacionCargo }) => {
  const lista = firmantes.slice(0, 3);
  const ancho = doc.page.width;
  const anchoColumna = 220;
  lista.forEach((f, i) => {
    const centro = ancho * CENTROS_FIRMAS[lista.length][i];
    const x = centro - anchoColumna / 2;
    const firma = imagenGuardada(f.imagen);
    if (firma)
      dibujarImagen(doc, firma, x + 30, y - 76, { fit: [anchoColumna - 60, 70], align: 'center', valign: 'bottom' });
    doc
      .font(fuenteNombre)
      .fontSize(tamano)
      .fillColor('#000000')
      .text(f.nombre, x, y, { width: anchoColumna, align: 'center' });
    doc
      .font(fuenteCargo)
      .fontSize(tamano)
      .text(f.cargo, x, y + separacionCargo, { width: anchoColumna, align: 'center' });
  });
};

// Una línea centrada con tramos de distintas letras: [{ texto, fuente }]
// (PDFKit no centra bien un texto "continued" que cambia de letra a mitad de línea)
const lineaCentrada = (doc, tramos, y, tamano) => {
  doc.fontSize(tamano);
  const anchos = tramos.map((t) => doc.font(t.fuente).widthOfString(t.texto));
  let x = (doc.page.width - anchos.reduce((a, b) => a + b, 0)) / 2;
  tramos.forEach((t, i) => {
    doc.font(t.fuente).text(t.texto, x, y, { lineBreak: false });
    x += anchos[i];
  });
};

// Código de validación, chico y discreto, para que cualquiera pueda comprobar el certificado
const pieValidacion = (doc, datos, { y, fuente }) => {
  doc
    .font(fuente)
    .fontSize(7.5)
    .fillColor('#8A8A8A')
    .text(`Código de validación: ${datos.codigo} · ${datos.urlValidacion}`, 0, y, {
      width: doc.page.width,
      align: 'center',
      link: datos.urlValidacion,
    });
};

// ---------- Modelo UNRaf ----------

const TEAL_UNRAF = '#31859B';
const AZUL_TITULO = '#1F3F99';

const dibujarUnraf = (doc, datos) => {
  const ancho = doc.page.width;
  const alto = doc.page.height;
  const x = 41;
  const util = ancho - x * 2;

  // Franjas arriba y abajo
  doc.rect(0, 0, ancho, 19).fill(TEAL_UNRAF);
  doc.rect(0, alto - 54, ancho, 25).fill(TEAL_UNRAF);

  // Logos: UNRaf a la izquierda, CCIRR a la derecha
  dibujarImagen(doc, LOGO_UNRAF, 86, 47, { fit: [205, 76], valign: 'center' });
  dibujarImagen(doc, LOGO_CCIRR, 594, 45, { fit: [112, 96], align: 'center', valign: 'center' });

  doc
    .font('Helvetica-Oblique')
    .fontSize(16)
    .fillColor('#000000')
    .text(
      'La Universidad Nacional de Rafaela y el Centro Comercial e Industrial de Rafaela y la Región certifican que:',
      x,
      163,
      { width: util, align: 'justify', lineGap: 1 },
    );

  doc
    .font('Helvetica-BoldOblique')
    .fontSize(34)
    .text(`${datos.nombre} ${datos.apellido}`, x, Math.max(doc.y + 14, 208), { width: util, align: 'center' });

  doc
    .font('Helvetica-Oblique')
    .fontSize(16)
    .text('Ha realizado el Programa ', x, Math.max(doc.y + 32, 290), { width: util, continued: true, lineGap: 4 });
  doc
    .font('Helvetica-BoldOblique')
    .fontSize(20.5)
    .fillColor(AZUL_TITULO)
    .text(`“${datos.capacitacion.nombre}”`, { continued: true });
  doc
    .font('Helvetica-Oblique')
    .fontSize(16)
    .fillColor('#000000')
    .text(`, llevado a cabo en formato ${textoModalidad(datos.clases)}.`);

  doc
    .font('Helvetica-Oblique')
    .fontSize(16)
    .text(
      `Se le extiende el presente certificado que así lo acredita ${textoDiasDelMes(fechaEmision(datos), { conArticulo: true })}.`,
      x,
      Math.max(doc.y + 26, 336),
      { width: util },
    );

  firmasInstitucionales(doc, datos.firmantes, {
    y: 472,
    fuenteNombre: 'Helvetica-Bold',
    fuenteCargo: 'Helvetica-Bold',
    tamano: 10,
    separacionCargo: 24,
  });
  pieValidacion(doc, datos, { y: alto - 21, fuente: 'Helvetica' });
};

// ---------- Modelo CAME ----------

const AZUL_CAME = '#005CAA';
const AZUL_CAME_FRANJA = '#0071C1';
const CELESTE_CAME = '#4AACC5';
const AZUL_CURSO = '#1F4E9A';

const dibujarCame = (doc, datos) => {
  const ancho = doc.page.width;
  const alto = doc.page.height;
  const x = 42;
  const util = ancho - x * 2;

  // Franja azul arriba y, abajo, franja de seis tramos azul y celeste
  doc.rect(0, 0, ancho, 13).fill(AZUL_CAME);
  for (let i = 0; i < 6; i += 1) {
    doc.rect((ancho / 6) * i, alto - 5, ancho / 6, 5).fill(i % 2 === 0 ? AZUL_CAME_FRANJA : CELESTE_CAME);
  }

  dibujarImagen(doc, LOGO_CAME, (ancho - 210) / 2, 25, { fit: [210, 92], align: 'center', valign: 'center' });

  doc.fillColor('#000000');
  lineaCentrada(
    doc,
    [
      { texto: 'La Confederación Argentina de la Mediana Empresa', fuente: 'calibri-negrita-italica' },
      { texto: ' - CAME - ', fuente: 'calibri-negrita' },
      { texto: 'certifica que:', fuente: 'calibri' },
    ],
    160,
    16,
  );

  doc
    .font('calibri-negrita-italica')
    .fontSize(37)
    .text(`${datos.nombre} ${datos.apellido}`, x, 196, { width: util, align: 'center' });

  const duracion = textoDuracion(duracionTotal(datos.clases));
  doc
    .font('calibri')
    .fontSize(16)
    .text('ha asistido al curso ', x, Math.max(doc.y + 26, 270), { width: util, continued: true, lineGap: 12 });
  doc
    .font('calibri-negrita-italica')
    .fontSize(20)
    .fillColor(AZUL_CURSO)
    .text(`“${datos.capacitacion.nombre}”`, { continued: true });
  doc
    .font('calibri')
    .fontSize(16)
    .fillColor('#000000')
    .text(
      `${duracion ? `, de ${duracion} de duración` : ''}, organizado por el Centro Comercial e Industrial de Rafaela y la Región.`,
    );

  doc
    .font('calibri')
    .fontSize(16)
    .text(
      `Se le extiende el presente certificado que así lo acredita ${textoDiasDelMes(fechaEmision(datos))}.`,
      x,
      Math.max(doc.y + 8, 352),
      { width: util },
    );

  firmasInstitucionales(doc, datos.firmantes, {
    y: 482,
    fuenteNombre: 'calibri-negrita',
    fuenteCargo: 'calibri',
    tamano: 10,
    separacionCargo: 12,
  });
  pieValidacion(doc, datos, { y: alto - 22, fuente: 'calibri' });
};

const MODELOS = { general: dibujarGeneral, unraf: dibujarUnraf, came: dibujarCame };

/**
 * Escribe el certificado en `destino` (un stream: la respuesta HTTP o un archivo).
 * datos: { nombre, apellido, dni, codigo, emitidoAt, capacitacion, clases, modelo, firmantes, logos, urlValidacion }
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
  (MODELOS[datos.modelo] || dibujarGeneral)(doc, datos);
  doc.end();
  return doc;
};
