import { Capacitacion, Material, Inscripcion } from '../models/index.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { httpError } from '../utils/httpError.js';
import {
  detectarTipoMaterial,
  guardarArchivo,
  borrarArchivo,
  rutaDeClave,
  MIME_POR_EXTENSION,
} from '../utils/archivos.js';
import { notificarMaterial } from '../services/notificaciones.service.js';

// Material de una capacitación (administración): archivos subidos o links

// Lo que se muestra: sin la clave interna del archivo
export const aRespuesta = (m) => ({
  id: m.id,
  titulo: m.titulo,
  tipo: m.tipo,
  url: m.tipo === 'link' ? m.url : null,
  nombreArchivo: m.nombreArchivo,
  tamano: m.tamano,
  createdAt: m.createdAt,
});

const buscar = async (id) => {
  const material = await Material.findByPk(id);
  if (!material) throw httpError('Material no encontrado.', 404);
  return material;
};

// Envía un archivo del material con su nombre original
export const enviarArchivo = (res, material) => {
  const ext = material.url.split('.').pop();
  res.setHeader('Content-Type', MIME_POR_EXTENSION[ext] || 'application/octet-stream');
  // filename: versión sin tildes para navegadores viejos; filename*: el nombre original completo
  const simple = material.nombreArchivo
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^\w.\- ]+/g, '_');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="${simple}"; filename*=UTF-8''${encodeURIComponent(material.nombreArchivo)}`,
  );
  res.sendFile(rutaDeClave(material.url), (error) => {
    if (error && !res.headersSent) res.status(404).json({ message: 'No se encontró el archivo.' });
  });
};

export const listMateriales = asyncHandler(async (req, res) => {
  const capacitacion = await Capacitacion.findByPk(req.params.capacitacionId, { attributes: ['id', 'nombre'] });
  if (!capacitacion) throw httpError('Capacitación no encontrada.', 404);
  const materiales = await Material.findAll({
    where: { capacitacionId: capacitacion.id },
    order: [
      ['createdAt', 'ASC'],
      ['titulo', 'ASC'],
    ],
  });
  // A cuántas personas les llegaría el aviso (inscripciones habilitadas)
  const habilitadas = await Inscripcion.count({
    where: { capacitacionId: capacitacion.id, estadoPago: ['no_corresponde', 'confirmado'] },
  });
  const inscriptos = await Inscripcion.count({ where: { capacitacionId: capacitacion.id } });
  res.json({
    capacitacion: { ...capacitacion.toJSON(), habilitadas, inscriptos },
    materiales: materiales.map(aRespuesta),
  });
});

// Un archivo (multipart, campo "archivo") o un link ({ titulo, url })
export const createMaterial = asyncHandler(async (req, res) => {
  const capacitacion = await Capacitacion.findByPk(req.params.capacitacionId);
  if (!capacitacion) throw httpError('Capacitación no encontrada.', 404);

  if (req.file) {
    const nombreOriginal = Buffer.from(req.file.originalname, 'latin1').toString('utf8');
    const tipo = detectarTipoMaterial(req.file.buffer, nombreOriginal);
    if (!tipo) throw httpError('Ese tipo de archivo no se admite. Subí PDF, Word, Excel, PowerPoint, imágenes o ZIP.');
    const clave = await guardarArchivo(req.file.buffer, 'materiales', tipo.ext);
    const titulo = (req.body.titulo || '').trim() || nombreOriginal.replace(/\.[^.]+$/, '');
    const material = await Material.create({
      capacitacionId: capacitacion.id,
      titulo: titulo.slice(0, 200),
      tipo: 'archivo',
      url: clave,
      nombreArchivo: nombreOriginal.slice(0, 255),
      tamano: req.file.size,
    });
    return res.status(201).json(aRespuesta(material));
  }

  const titulo = (req.body.titulo || '').trim();
  const url = (req.body.url || '').trim();
  if (!url) throw httpError('Elegí un archivo o escribí un link.');
  if (!/^https?:\/\/\S+$/i.test(url)) throw httpError('El link tiene que empezar con https://');
  if (!titulo) throw httpError('Escribí un título para el link.');
  const material = await Material.create({
    capacitacionId: capacitacion.id,
    titulo: titulo.slice(0, 200),
    tipo: 'link',
    url: url.slice(0, 500),
  });
  res.status(201).json(aRespuesta(material));
});

export const updateMaterial = asyncHandler(async (req, res) => {
  const material = await buscar(req.params.id);
  const titulo = (req.body.titulo || '').trim();
  if (!titulo) throw httpError('El título no puede quedar vacío.');
  await material.update({ titulo: titulo.slice(0, 200) });
  res.json(aRespuesta(material));
});

export const deleteMaterial = asyncHandler(async (req, res) => {
  const material = await buscar(req.params.id);
  const clave = material.tipo === 'archivo' ? material.url : null;
  await material.destroy();
  await borrarArchivo(clave).catch(() => {});
  res.status(204).end();
});

export const descargarMaterial = asyncHandler(async (req, res) => {
  const material = await buscar(req.params.id);
  if (material.tipo !== 'archivo') throw httpError('Este material es un link, no un archivo.');
  enviarArchivo(res, material);
});

export const avisarMaterial = asyncHandler(async (req, res) => {
  const enviados = await notificarMaterial(req.params.capacitacionId);
  res.status(202).json({ enviados });
});
