import { Capacitacion, Empresa, Firmante, Inscripcion, Logo } from '../models/index.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { httpError } from '../utils/httpError.js';
import { detectarTipo, guardarArchivo, borrarArchivo, rutaDeClave } from '../utils/archivos.js';
import { generarCertificadoPdf } from '../services/certificadoPdf.service.js';
import { datosParaPdf, emitir, pendientesDeEmitir } from '../services/certificados.service.js';
import { notificarCertificado } from '../services/notificaciones.service.js';
import {
  certificadosDeCapacitacion,
  certificadosDeEmpresa,
  enviarZip,
  zipDeCertificados,
} from '../services/certificadosZip.service.js';

// Certificados (administración): firmantes, logos, vista previa, emisión, descarga y anulación

// ---------- Imágenes (firmas y logos) ----------

// El generador de PDF solo admite PNG y JPG
const leerImagen = (archivo) => {
  const tipo = detectarTipo(archivo.buffer);
  if (!tipo || !['png', 'jpg'].includes(tipo.ext)) throw httpError('La imagen tiene que ser PNG o JPG.');
  return tipo;
};

const enviarImagen = (res, clave) => {
  if (!clave) throw httpError('Sin imagen.', 404);
  res.sendFile(rutaDeClave(clave), (error) => {
    if (error && !res.headersSent) res.status(404).json({ message: 'No se encontró la imagen.' });
  });
};

const firmantePublico = (f) => ({
  id: f.id,
  nombre: f.nombre,
  cargo: f.cargo,
  porDefecto: f.porDefecto,
  tieneImagen: Boolean(f.imagen),
});

// ---------- Firmantes ----------

export const listFirmantes = asyncHandler(async (req, res) => {
  const firmantes = await Firmante.findAll({ order: [['createdAt', 'ASC']] });
  res.json(firmantes.map(firmantePublico));
});

export const createFirmante = asyncHandler(async (req, res) => {
  const nombre = (req.body.nombre || '').trim();
  const cargo = (req.body.cargo || '').trim();
  if (!nombre || !cargo) throw httpError('Escribí el nombre y el cargo.');
  const imagen = req.file ? await guardarArchivo(req.file.buffer, 'firmas', leerImagen(req.file).ext) : null;
  const firmante = await Firmante.create({
    nombre: nombre.slice(0, 120),
    cargo: cargo.slice(0, 120),
    imagen,
    porDefecto: req.body.porDefecto === 'true' || req.body.porDefecto === true,
  });
  res.status(201).json(firmantePublico(firmante));
});

export const updateFirmante = asyncHandler(async (req, res) => {
  const firmante = await Firmante.findByPk(req.params.id);
  if (!firmante) throw httpError('Firmante no encontrado.', 404);
  const cambios = {};
  if (req.body.nombre !== undefined) cambios.nombre = String(req.body.nombre).trim().slice(0, 120);
  if (req.body.cargo !== undefined) cambios.cargo = String(req.body.cargo).trim().slice(0, 120);
  if (cambios.nombre === '' || cambios.cargo === '') throw httpError('El nombre y el cargo no pueden quedar vacíos.');
  if (req.body.porDefecto !== undefined)
    cambios.porDefecto = req.body.porDefecto === 'true' || req.body.porDefecto === true;
  const anterior = firmante.imagen;
  if (req.file) cambios.imagen = await guardarArchivo(req.file.buffer, 'firmas', leerImagen(req.file).ext);
  await firmante.update(cambios);
  if (req.file) await borrarArchivo(anterior).catch(() => {});
  res.json(firmantePublico(firmante));
});

export const deleteFirmante = asyncHandler(async (req, res) => {
  const firmante = await Firmante.findByPk(req.params.id);
  if (!firmante) throw httpError('Firmante no encontrado.', 404);
  const imagen = firmante.imagen;
  await firmante.destroy();
  await borrarArchivo(imagen).catch(() => {});
  res.status(204).end();
});

export const imagenFirmante = asyncHandler(async (req, res) => {
  const firmante = await Firmante.findByPk(req.params.id);
  if (!firmante) throw httpError('Firmante no encontrado.', 404);
  enviarImagen(res, firmante.imagen);
});

// ---------- Logos ----------

export const listLogos = asyncHandler(async (req, res) => {
  const logos = await Logo.findAll({ order: [['createdAt', 'ASC']] });
  res.json(logos.map((l) => ({ id: l.id, nombre: l.nombre })));
});

export const createLogo = asyncHandler(async (req, res) => {
  const nombre = (req.body.nombre || '').trim();
  if (!nombre) throw httpError('Escribí un nombre para el logo.');
  if (!req.file) throw httpError('Elegí la imagen del logo.');
  const imagen = await guardarArchivo(req.file.buffer, 'logos', leerImagen(req.file).ext);
  const logo = await Logo.create({ nombre: nombre.slice(0, 120), imagen });
  res.status(201).json({ id: logo.id, nombre: logo.nombre });
});

export const deleteLogo = asyncHandler(async (req, res) => {
  const logo = await Logo.findByPk(req.params.id);
  if (!logo) throw httpError('Logo no encontrado.', 404);
  const imagen = logo.imagen;
  await logo.destroy();
  await borrarArchivo(imagen).catch(() => {});
  res.status(204).end();
});

export const imagenLogo = asyncHandler(async (req, res) => {
  const logo = await Logo.findByPk(req.params.id);
  if (!logo) throw httpError('Logo no encontrado.', 404);
  enviarImagen(res, logo.imagen);
});

// ---------- PDF ----------

const nombreArchivo = (persona, capacitacion) =>
  `certificado-${persona.apellido}-${persona.nombre}-${capacitacion.nombre}`
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\w-]+/g, '-')
    .slice(0, 100);

export const enviarPdf = async (res, capacitacion, persona, { descarga = false } = {}) => {
  const datos = await datosParaPdf(capacitacion, persona);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader(
    'Content-Disposition',
    `${descarga ? 'attachment' : 'inline'}; filename="${nombreArchivo(persona, capacitacion)}.pdf"`,
  );
  generarCertificadoPdf(datos, res);
};

const buscarCapacitacion = async (id) => {
  const capacitacion = await Capacitacion.findByPk(id);
  if (!capacitacion) throw httpError('Capacitación no encontrada.', 404);
  return capacitacion;
};

// Vista previa con datos de ejemplo (para revisar firmantes y logos antes de emitir)
export const vistaPrevia = asyncHandler(async (req, res) => {
  const capacitacion = await buscarCapacitacion(req.params.capacitacionId);
  await enviarPdf(res, capacitacion, {
    nombre: 'Nombre',
    apellido: 'Apellido de ejemplo',
    dni: '30000000',
    codigoCertificado: 'CCIRR-00-MUESTRA',
    certificadoEmitidoAt: new Date(),
  });
});

// Emite los certificados que faltan y avisa por mail a cada persona
export const emitirCertificados = asyncHandler(async (req, res) => {
  const capacitacion = await buscarCapacitacion(req.params.capacitacionId);
  if (!capacitacion.entregaCertificado) throw httpError('Esta capacitación no entrega certificado.');
  const pendientes = await pendientesDeEmitir(capacitacion);
  for (const inscripcion of pendientes) {
    await emitir(inscripcion);
    if (req.body.notificar !== false) {
      notificarCertificado(inscripcion, capacitacion).catch((e) => console.error('[mail] Certificado:', e.message));
    }
  }
  res.json({ emitidos: pendientes.length });
});

const buscarInscripcion = async (id) => {
  const inscripcion = await Inscripcion.findByPk(id);
  if (!inscripcion) throw httpError('Inscripción no encontrada.', 404);
  return inscripcion;
};

export const descargarCertificado = asyncHandler(async (req, res) => {
  const inscripcion = await buscarInscripcion(req.params.id);
  if (!inscripcion.codigoCertificado) throw httpError('Esta persona todavía no tiene certificado.', 404);
  await enviarPdf(res, await buscarCapacitacion(inscripcion.capacitacionId), inscripcion, { descarga: true });
});

// Emite el certificado de una persona aunque no cumpla las condiciones (decisión de quien administra)
export const emitirUno = asyncHandler(async (req, res) => {
  const inscripcion = await buscarInscripcion(req.params.id);
  if (inscripcion.codigoCertificado) throw httpError('Esta persona ya tiene certificado.');
  const capacitacion = await buscarCapacitacion(inscripcion.capacitacionId);
  await emitir(inscripcion);
  if (req.body.notificar !== false) {
    notificarCertificado(inscripcion, capacitacion).catch((e) => console.error('[mail] Certificado:', e.message));
  }
  res.json({
    codigoCertificado: inscripcion.codigoCertificado,
    certificadoEmitidoAt: inscripcion.certificadoEmitidoAt,
  });
});

// Anula un certificado: el código deja de ser válido y la persona ya no lo puede descargar
export const anularCertificado = asyncHandler(async (req, res) => {
  const inscripcion = await buscarInscripcion(req.params.id);
  await inscripcion.update({ codigoCertificado: null, certificadoEmitidoAt: null });
  res.status(204).end();
});

// ---------- Varios certificados en un ZIP ----------

export const zipCapacitacion = asyncHandler(async (req, res) => {
  const capacitacion = await buscarCapacitacion(req.params.capacitacionId);
  const zip = await zipDeCertificados(await certificadosDeCapacitacion(capacitacion.id));
  enviarZip(res, zip, `certificados-${capacitacion.nombre}`);
});

// Todos los certificados del personal de una empresa (o de una capacitación, con ?capacitacion=id)
export const zipEmpresa = asyncHandler(async (req, res) => {
  const empresa = await Empresa.findByPk(req.params.id, { attributes: ['id', 'nombre'] });
  if (!empresa) throw httpError('Empresa no encontrada.', 404);
  const inscripciones = await certificadosDeEmpresa(empresa.id, { capacitacionId: req.query.capacitacion || null });
  enviarZip(res, await zipDeCertificados(inscripciones, { carpetas: true }), `certificados-${empresa.nombre}`);
});
