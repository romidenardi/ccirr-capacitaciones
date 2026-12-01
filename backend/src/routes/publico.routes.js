import { Router } from 'express';
import { body, param } from 'express-validator';
import rateLimit from 'express-rate-limit';
import {
  getCapacitacionPublica,
  buscarEmpresaPorCuit,
  crearInscripcion,
  getMiInscripcion,
  descargarMiMaterial,
  descargarMiCertificado,
  validarCertificado,
  solicitarAccesoEmpresa,
  getPortalEmpresa,
  descargarCertificadoEmpresa,
} from '../controllers/publico.controller.js';
import { validate } from '../middlewares/validate.middleware.js';
import { subirComprobante } from '../config/multer.js';
import { cuitValido } from '../utils/cuit.js';
import { CANALES } from '../models/inscripcion.model.js';
import { RESTRICCIONES } from '../utils/camposFormulario.js';

// Rutas sin login: las usa el formulario público de inscripción
const router = Router();

const limite = (cantidad, minutos, mensaje) =>
  rateLimit({
    windowMs: minutos * 60 * 1000,
    limit: cantidad,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { message: mensaje },
  });

// Una misma conexión: hasta 10 inscripciones por hora y 60 búsquedas de CUIT cada 15 minutos
const limiteInscripciones = limite(
  10,
  60,
  'Se hicieron demasiadas inscripciones desde esta conexión. Probá más tarde.',
);
const limiteCuit = limite(60, 15, 'Demasiadas búsquedas. Esperá unos minutos.');
const limiteAcceso = limite(120, 15, 'Demasiados pedidos. Esperá unos minutos.');
// Pedidos de acceso de empresas: pocos por conexión, para que no se use para mandar mails masivos
const limitePedidoAcceso = limite(5, 15, 'Ya pediste el acceso varias veces. Esperá unos minutos y revisá tu mail.');

const inscripcionRules = [
  body('nombre').trim().notEmpty().withMessage('Escribí tu nombre.').isLength({ max: 100 }),
  body('apellido').trim().notEmpty().withMessage('Escribí tu apellido.').isLength({ max: 100 }),
  body('email').trim().isEmail().withMessage('Escribí un mail válido.').isLength({ max: 200 }),
  // Qué campos son obligatorios lo decide cada capacitación (lo controla el controlador).
  // Acá solo se revisa el formato de lo que llega.
  body('telefono').optional({ values: 'falsy' }).isLength({ max: 40 }).withMessage('El teléfono es demasiado largo.'),
  body('cuit')
    .optional({ values: 'falsy' })
    .custom(cuitValido)
    .withMessage('El CUIT no es válido. Revisá los números.'),
  body('organizacion')
    .optional({ values: 'falsy' })
    .isLength({ max: 200 })
    .withMessage('El nombre es demasiado largo.'),
  body('cargo').optional({ values: 'falsy' }).isLength({ max: 120 }).withMessage('El cargo es demasiado largo.'),
  body('restriccionAlimentaria').optional({ values: 'falsy' }).isIn(RESTRICCIONES).withMessage('Opción no válida.'),
  body('restriccionOtra')
    .optional({ values: 'falsy' })
    .isLength({ max: 200 })
    .withMessage('El detalle es demasiado largo.'),
  body('dni')
    .optional({ values: 'falsy' })
    .matches(/^\d{7,9}$/)
    .withMessage('El DNI tiene que tener solo números (7 u 8 dígitos).'),
  body('fechaNacimiento').optional({ values: 'falsy' }).isISO8601().withMessage('La fecha de nacimiento no es válida.'),
  body('comoSeEntero').optional({ values: 'falsy' }).isIn(CANALES).withMessage('Opción no válida.'),
  body('consentimiento').equals('true').withMessage('Tenés que aceptar el uso de tus datos para inscribirte.'),
];

router.get('/capacitaciones/:slug', getCapacitacionPublica);
router.get('/empresas/cuit/:cuit', limiteCuit, param('cuit').isLength({ max: 20 }), validate, buscarEmpresaPorCuit);
router.post(
  '/capacitaciones/:slug/inscripciones',
  limiteInscripciones,
  subirComprobante,
  inscripcionRules,
  validate,
  crearInscripcion,
);

router.get('/mi-inscripcion/:token', limiteAcceso, getMiInscripcion);
router.get('/mi-inscripcion/:token/materiales/:materialId', limiteAcceso, descargarMiMaterial);
router.get('/mi-inscripcion/:token/certificado', limiteAcceso, descargarMiCertificado);
router.get('/certificados/:codigo', limiteCuit, param('codigo').isLength({ max: 30 }), validate, validarCertificado);

router.post(
  '/empresas/acceso',
  limitePedidoAcceso,
  body('email').trim().isEmail().withMessage('Escribí un mail válido.'),
  validate,
  solicitarAccesoEmpresa,
);
router.get('/empresa/:token', limiteAcceso, getPortalEmpresa);
router.get('/empresa/:token/certificados/:inscripcionId', limiteAcceso, descargarCertificadoEmpresa);

export default router;
