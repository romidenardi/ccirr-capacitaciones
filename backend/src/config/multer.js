import multer from 'multer';

// Comprobantes de pago: un solo archivo de hasta 5 MB, en memoria (se revisa su contenido antes de guardarlo)
export const subirComprobante = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 30 },
}).single('comprobante');

// Material de una capacitación: un archivo de hasta 25 MB
export const subirMaterial = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024, files: 1, fields: 10 },
}).single('archivo');

// Padrón de socios: un Excel de hasta 5 MB
export const subirPlanilla = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 5 },
}).single('planilla');

// Imágenes para certificados (firmas y logos): una imagen de hasta 5 MB
export const subirImagen = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 10 },
}).single('imagen');
