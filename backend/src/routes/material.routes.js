import { Router } from 'express';
import {
  listMateriales,
  createMaterial,
  updateMaterial,
  deleteMaterial,
  descargarMaterial,
  avisarMaterial,
} from '../controllers/material.controller.js';
import { requireAuth } from '../middlewares/auth.middleware.js';
import { subirMaterial } from '../config/multer.js';

// Material de las capacitaciones (administración). Cada ruta pide sesión.
const router = Router();

router.get('/capacitaciones/:capacitacionId/materiales', requireAuth, listMateriales);
router.post('/capacitaciones/:capacitacionId/materiales', requireAuth, subirMaterial, createMaterial);
router.post('/capacitaciones/:capacitacionId/materiales/avisar', requireAuth, avisarMaterial);
router.put('/materiales/:id', requireAuth, updateMaterial);
router.delete('/materiales/:id', requireAuth, deleteMaterial);
router.get('/materiales/:id/archivo', requireAuth, descargarMaterial);

export default router;
