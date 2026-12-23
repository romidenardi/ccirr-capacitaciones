import { Router } from 'express';
import { body } from 'express-validator';
import {
  listEmpresas,
  listRubros,
  getEmpresa,
  createEmpresa,
  updateEmpresa,
  deleteEmpresa,
  enviarAccesoEmpresa,
  importarPadron,
  descargarModeloPadron,
} from '../controllers/empresa.controller.js';
import { zipEmpresa } from '../controllers/certificado.controller.js';
import { subirPlanilla } from '../config/multer.js';
import { validate } from '../middlewares/validate.middleware.js';
import { requireAuth } from '../middlewares/auth.middleware.js';
import { cuitValido } from '../utils/cuit.js';

const router = Router();

const commonRules = [
  body('rubro').optional({ values: 'null' }).isLength({ max: 120 }).withMessage('El rubro es demasiado largo.'),
  body('emailContacto').optional({ values: 'falsy' }).isEmail().withMessage('El mail de contacto no es válido.'),
  body(['esSocia', 'pendienteRevision']).optional().isBoolean().withMessage('Valor no válido.'),
];

// El CUIT es obligatorio: identifica a la empresa cuando alguien lo escribe en el formulario de inscripción
// (para saber si ya está cargada y si es socia). Al editar, solo se valida si viene en el pedido.
const cuitRule = (opcional) => {
  const regla = body('cuit');
  return (opcional ? regla.optional() : regla)
    .custom((valor) => String(valor ?? '').trim() !== '')
    .withMessage('El CUIT es obligatorio.')
    .bail()
    .custom(cuitValido)
    .withMessage('El CUIT no es válido. Revisá los números.');
};

const createRules = [
  cuitRule(false),
  body('nombre').trim().notEmpty().withMessage('El nombre es obligatorio.'),
  body('nombre').isLength({ max: 200 }).withMessage('El nombre es demasiado largo.'),
  ...commonRules,
];

const updateRules = [
  cuitRule(true),
  body('nombre').optional().trim().notEmpty().withMessage('El nombre no puede quedar vacío.'),
  ...commonRules,
];

// Gestión de empresas: solo administración
router.use(requireAuth);

router.get('/', listEmpresas);
router.get('/rubros', listRubros);
// Padrón de socios desde Excel (antes de '/:id' para que no se confunda con un id)
router.get('/importar/modelo', descargarModeloPadron);
router.post('/importar', subirPlanilla, importarPadron);
router.get('/:id', getEmpresa);
router.post('/', createRules, validate, createEmpresa);
router.put('/:id', updateRules, validate, updateEmpresa);
router.delete('/:id', deleteEmpresa);
router.post('/:id/acceso', enviarAccesoEmpresa);
router.get('/:id/certificados/zip', zipEmpresa);

export default router;
