import { Router } from 'express';
import {
  listMateriales,
  createMaterial,
  updateMaterial,
  deleteMaterial,
  descargarMaterial,
  avisarMaterial,
} from '../controllers/material.controller.js';
import { requireAuthDocente, accesoCapacitacion, accesoMaterial } from '../middlewares/auth.middleware.js';
import { subirMaterial } from '../config/multer.js';

// Material de las capacitaciones. Lo gestionan administración y los docentes de cada capacitación.
const router = Router();

router.get('/capacitaciones/:capacitacionId/materiales', requireAuthDocente, accesoCapacitacion, listMateriales);
router.post(
  '/capacitaciones/:capacitacionId/materiales',
  requireAuthDocente,
  accesoCapacitacion,
  subirMaterial,
  createMaterial,
);
router.post(
  '/capacitaciones/:capacitacionId/materiales/avisar',
  requireAuthDocente,
  accesoCapacitacion,
  avisarMaterial,
);
router.put('/materiales/:id', requireAuthDocente, accesoMaterial, updateMaterial);
router.delete('/materiales/:id', requireAuthDocente, accesoMaterial, deleteMaterial);
router.get('/materiales/:id/archivo', requireAuthDocente, accesoMaterial, descargarMaterial);

export default router;
