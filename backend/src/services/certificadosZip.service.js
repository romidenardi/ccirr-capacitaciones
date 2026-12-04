import { PassThrough } from 'node:stream';
import pkg from 'sequelize';
const { Op } = pkg;
import { Capacitacion, Inscripcion } from '../models/index.js';
import { generarCertificadoPdf } from './certificadoPdf.service.js';
import { conPersona, datosDeCapacitacion } from './certificados.service.js';
import { crearZip, nombreSeguro, sinRepetir } from '../utils/zip.js';
import { httpError } from '../utils/httpError.js';

// ZIP con varios certificados: los de una capacitación, o los de una empresa (una carpeta por capacitación)

// Tope por descarga, para no cargar demasiado el servidor (cada PDF se arma en memoria)
export const MAXIMO_CERTIFICADOS_ZIP = 300;

const pdfEnMemoria = (datos) =>
  new Promise((resolve, reject) => {
    const salida = new PassThrough();
    const partes = [];
    salida.on('data', (parte) => partes.push(parte));
    salida.on('end', () => resolve(Buffer.concat(partes)));
    salida.on('error', reject);
    generarCertificadoPdf(datos, salida);
  });

// inscripciones: solo las que tienen certificado emitido
export const zipDeCertificados = async (inscripciones, { carpetas = false } = {}) => {
  const conCertificado = inscripciones.filter((i) => i.codigoCertificado);
  if (!conCertificado.length) throw httpError('No hay certificados emitidos para descargar.', 404);
  if (conCertificado.length > MAXIMO_CERTIFICADOS_ZIP) {
    throw httpError(
      `Son ${conCertificado.length} certificados: el máximo por descarga es ${MAXIMO_CERTIFICADOS_ZIP}. Descargalos por capacitación.`,
    );
  }

  const bases = new Map();
  const unico = sinRepetir();
  const archivos = [];
  for (const inscripcion of conCertificado) {
    if (!bases.has(inscripcion.capacitacionId)) {
      const capacitacion = await Capacitacion.findByPk(inscripcion.capacitacionId);
      bases.set(inscripcion.capacitacionId, await datosDeCapacitacion(capacitacion));
    }
    const base = bases.get(inscripcion.capacitacionId);
    const archivo = `${nombreSeguro(`${inscripcion.apellido} ${inscripcion.nombre}`)}.pdf`;
    archivos.push({
      nombre: unico(carpetas ? `${nombreSeguro(base.capacitacion.nombre)}/${archivo}` : archivo),
      datos: await pdfEnMemoria(conPersona(base, inscripcion)),
    });
  }
  return crearZip(archivos);
};

const ordenPersonas = [
  ['apellido', 'ASC'],
  ['nombre', 'ASC'],
];

export const certificadosDeCapacitacion = (capacitacionId) =>
  Inscripcion.findAll({ where: { capacitacionId, codigoCertificado: { [Op.ne]: null } }, order: ordenPersonas });

// Certificados del personal de una empresa, ordenados por capacitación. En el portal de la empresa,
// solo los de quienes aceptaron compartirlos con su organización. Opcional: de una sola capacitación.
export const certificadosDeEmpresa = (empresaId, { soloCompartidos = false, capacitacionId = null } = {}) =>
  Inscripcion.findAll({
    where: {
      empresaId,
      codigoCertificado: { [Op.ne]: null },
      ...(soloCompartidos ? { comparteConOrganizacion: true } : {}),
      ...(capacitacionId ? { capacitacionId } : {}),
    },
    include: [{ model: Capacitacion, attributes: ['nombre'] }],
    order: [[Capacitacion, 'nombre', 'ASC'], ...ordenPersonas],
  });

// Envía el ZIP como descarga, con el nombre completo (tildes incluidas) para los navegadores que lo admiten
export const enviarZip = (res, zip, nombre) => {
  const simple = nombre
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^\w-]+/g, '-')
    .slice(0, 100);
  res.setHeader('Content-Type', 'application/zip');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="${simple}.zip"; filename*=UTF-8''${encodeURIComponent(nombre)}.zip`,
  );
  res.setHeader('Content-Length', zip.length);
  res.end(zip);
};
