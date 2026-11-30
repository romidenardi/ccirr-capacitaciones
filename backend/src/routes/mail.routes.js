import { Router } from 'express';
import { listMails, enviarPrueba, reintentarMail } from '../controllers/mail.controller.js';
import { requireAuth } from '../middlewares/auth.middleware.js';

// Registro de mails y prueba de envío (administración)
const router = Router();

router.use(requireAuth);

router.get('/', listMails);
router.post('/prueba', enviarPrueba);
router.post('/:id/reintentar', reintentarMail);

export default router;
