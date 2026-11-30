import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';

// Archivos subidos (comprobantes de pago y, más adelante, material). Se guardan en la carpeta UPLOADS_DIR:
// en la compu, backend/uploads; en Railway, un volumen (disco que no se borra con cada deploy).
// En la base solo se guarda la "clave" del archivo: carpeta/nombre (ej. comprobantes/3f2a….pdf).

export const carpetaUploads = () => path.resolve(process.env.UPLOADS_DIR || 'uploads');

// Tipo real del archivo según sus primeros bytes (no se confía en la extensión ni en lo que diga el navegador)
export const detectarTipo = (buffer) => {
  if (!buffer || buffer.length < 12) return null;
  if (buffer.subarray(0, 5).toString('latin1') === '%PDF-') return { ext: 'pdf', mime: 'application/pdf' };
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return { ext: 'jpg', mime: 'image/jpeg' };
  if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return { ext: 'png', mime: 'image/png' };
  }
  if (buffer.subarray(0, 4).toString('latin1') === 'RIFF' && buffer.subarray(8, 12).toString('latin1') === 'WEBP') {
    return { ext: 'webp', mime: 'image/webp' };
  }
  return null;
};

// Material: además de PDF e imágenes, documentos de Office y ZIP.
// Los .docx, .xlsx, .pptx y .zip son internamente ZIP; los .doc, .xls y .ppt viejos tienen otra firma.
// En esos casos el contenido confirma la familia y la extensión original dice cuál es.
const MIMES = {
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  zip: 'application/zip',
  doc: 'application/msword',
  xls: 'application/vnd.ms-excel',
  ppt: 'application/vnd.ms-powerpoint',
};

export const detectarTipoMaterial = (buffer, nombreOriginal = '') => {
  const basico = detectarTipo(buffer);
  if (basico) return basico;
  if (!buffer || buffer.length < 8) return null;
  const ext = String(nombreOriginal).split('.').pop().toLowerCase();
  const esZip = buffer[0] === 0x50 && buffer[1] === 0x4b && buffer[2] === 0x03 && buffer[3] === 0x04;
  const esOle = buffer.subarray(0, 8).equals(Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]));
  if (esZip) {
    const final = ['docx', 'xlsx', 'pptx', 'zip'].includes(ext) ? ext : 'zip';
    return { ext: final, mime: MIMES[final] };
  }
  if (esOle && ['doc', 'xls', 'ppt'].includes(ext)) return { ext, mime: MIMES[ext] };
  return null;
};

export const MIME_POR_EXTENSION = {
  pdf: 'application/pdf',
  jpg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  ...MIMES,
};

// La clave nunca puede salir de la carpeta de uploads (evita pedir "../../.env")
export const rutaDeClave = (clave) => {
  const base = carpetaUploads();
  const ruta = path.resolve(base, clave);
  if (!ruta.startsWith(base + path.sep)) throw new Error('Clave de archivo inválida');
  return ruta;
};

export const guardarArchivo = async (buffer, carpeta, ext) => {
  const clave = `${carpeta}/${crypto.randomUUID()}.${ext}`;
  const ruta = rutaDeClave(clave);
  await fs.mkdir(path.dirname(ruta), { recursive: true });
  await fs.writeFile(ruta, buffer);
  return clave;
};

export const borrarArchivo = async (clave) => {
  if (!clave) return;
  await fs.rm(rutaDeClave(clave), { force: true });
};
