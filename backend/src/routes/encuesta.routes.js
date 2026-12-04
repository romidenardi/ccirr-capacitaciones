import { Router } from 'express';
import { getEncuesta, guardarPreguntas, avisarEncuesta, exportarEncuesta } from '../controllers/encuesta.controller.js';
import { requireAuth } from '../middlewares/auth.middleware.js';

// Encuesta de satisfacción (administración). Cada ruta pide sesión.
const router = Router();

router.get('/capacitaciones/:capacitacionId/encuesta', requireAuth, getEncuesta);
router.put('/capacitaciones/:capacitacionId/encuesta', requireAuth, guardarPreguntas);
router.post('/capacitaciones/:capacitacionId/encuesta/avisar', requireAuth, avisarEncuesta);
router.get('/capacitaciones/:capacitacionId/encuesta/excel', requireAuth, exportarEncuesta);

export default router;
