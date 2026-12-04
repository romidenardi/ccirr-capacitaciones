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
  responderMiEncuesta,
  recuperarMiInscripcion,
  validarCertificado,
  solicitarAccesoEmpresa,
  getPortalEmpresa,
  descargarCertificadoEmpresa,
  zipCertificadosEmpresa,
} from '../controllers/publico.controller.js';
import { validate } from '../middlewares/validate.middleware.js';
import { subirComprobante } from '../config/multer.js';
import { cuitValido } from '../utils/cuit.js';
import { CANALES } from '../models/inscripcion.model.js';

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
// Pedidos de links por mail (empresas y Mi inscripción): pocos por conexión, para que no se use para mandar mails masivos
const limitePedidoAcceso = limite(5, 15, 'Ya pediste el acceso varias veces. Esperá unos minutos y revisá tu mail.');

const inscripcionRules = [
  // Los datos de cada persona (pueden ser varias) y qué campos son obligatorios los controla el controlador.
  // Acá se revisa lo que va una sola vez por formulario.
  body('cuit')
    .optional({ values: 'falsy' })
    .custom(cuitValido)
    .withMessage('El CUIT no es válido. Revisá los números.'),
  body('organizacion')
    .optional({ values: 'falsy' })
    .isLength({ max: 200 })
    .withMessage('El nombre es demasiado largo.'),
  body('comoSeEntero').optional({ values: 'falsy' }).isIn(CANALES).withMessage('Opción no válida.'),
  body('consentimiento').equals('true').withMessage('Tenés que aceptar el uso de los datos para inscribirte.'),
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

router.post(
  '/mi-inscripcion/recuperar',
  limitePedidoAcceso,
  body('email').trim().isEmail().withMessage('Escribí un mail válido.'),
  validate,
  recuperarMiInscripcion,
);
router.get('/mi-inscripcion/:token', limiteAcceso, getMiInscripcion);
router.get('/mi-inscripcion/:token/materiales/:materialId', limiteAcceso, descargarMiMaterial);
router.get('/mi-inscripcion/:token/certificado', limiteAcceso, descargarMiCertificado);
router.post('/mi-inscripcion/:token/encuesta', limiteAcceso, responderMiEncuesta);
router.get('/certificados/:codigo', limiteCuit, param('codigo').isLength({ max: 30 }), validate, validarCertificado);

router.post(
  '/empresas/acceso',
  limitePedidoAcceso,
  body('email').trim().isEmail().withMessage('Escribí un mail válido.'),
  validate,
  solicitarAccesoEmpresa,
);
router.get('/empresa/:token', limiteAcceso, getPortalEmpresa);
// El ZIP arma muchos PDF a la vez: pocas descargas por conexión
const limiteZip = limite(10, 15, 'Descargaste muchos ZIP seguidos. Esperá unos minutos.');
router.get('/empresa/:token/certificados/zip', limiteZip, zipCertificadosEmpresa);
router.get('/empresa/:token/certificados/:inscripcionId', limiteAcceso, descargarCertificadoEmpresa);

export default router;
