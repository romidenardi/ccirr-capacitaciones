import { Router } from 'express';
import {
  listFirmantes,
  createFirmante,
  updateFirmante,
  deleteFirmante,
  imagenFirmante,
  listLogos,
  createLogo,
  deleteLogo,
  imagenLogo,
  vistaPrevia,
  emitirCertificados,
  descargarCertificado,
  emitirUno,
  anularCertificado,
  zipCapacitacion,
} from '../controllers/certificado.controller.js';
import { requireAuth } from '../middlewares/auth.middleware.js';
import { subirImagen } from '../config/multer.js';

// Certificados (administración). Cada ruta pide sesión.
const router = Router();

router.get('/firmantes', requireAuth, listFirmantes);
router.post('/firmantes', requireAuth, subirImagen, createFirmante);
router.put('/firmantes/:id', requireAuth, subirImagen, updateFirmante);
router.delete('/firmantes/:id', requireAuth, deleteFirmante);
router.get('/firmantes/:id/imagen', requireAuth, imagenFirmante);

router.get('/logos', requireAuth, listLogos);
router.post('/logos', requireAuth, subirImagen, createLogo);
router.delete('/logos/:id', requireAuth, deleteLogo);
router.get('/logos/:id/imagen', requireAuth, imagenLogo);

router.get('/capacitaciones/:capacitacionId/certificados/vista-previa', requireAuth, vistaPrevia);
router.post('/capacitaciones/:capacitacionId/certificados/emitir', requireAuth, emitirCertificados);
router.get('/capacitaciones/:capacitacionId/certificados/zip', requireAuth, zipCapacitacion);

router.get('/inscripciones/:id/certificado', requireAuth, descargarCertificado);
router.post('/inscripciones/:id/certificado', requireAuth, emitirUno);
router.delete('/inscripciones/:id/certificado', requireAuth, anularCertificado);

export default router;
