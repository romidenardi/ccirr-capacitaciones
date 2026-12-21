import { Router } from 'express';
import { body } from 'express-validator';
import {
  listInscripciones,
  getInscripcion,
  createInscripcion,
  updateInscripcion,
  deleteInscripcion,
  cambiarPago,
  subirComprobante,
  verComprobante,
  marcarAsistencia,
  exportarInscriptos,
  reenviarMail,
} from '../controllers/inscripcion.controller.js';
import { validate } from '../middlewares/validate.middleware.js';
import { requireAuth, requireAuthDocente, accesoCapacitacion } from '../middlewares/auth.middleware.js';
import { subirComprobante as recibirArchivo } from '../config/multer.js';
import { cuilCoincideConDni, cuilValido, cuitValido } from '../utils/cuit.js';
import { CANALES } from '../models/inscripcion.model.js';
import { RESTRICCIONES } from '../utils/camposFormulario.js';

// Gestión de inscriptos (administración). Cada ruta pide sesión.
const router = Router();

const datosRules = (obligatorio) => {
  const campo = (nombre, mensaje) =>
    obligatorio
      ? body(nombre).trim().notEmpty().withMessage(mensaje)
      : body(nombre).optional().trim().notEmpty().withMessage(mensaje);
  return [
    campo('nombre', 'Escribí el nombre.'),
    campo('apellido', 'Escribí el apellido.'),
    (obligatorio ? body('email') : body('email').optional()).trim().isEmail().withMessage('Escribí un mail válido.'),
    body('cuit').optional({ values: 'falsy' }).custom(cuitValido).withMessage('El CUIT no es válido.'),
    body('dni')
      .optional({ values: 'falsy' })
      .matches(/^\d{7,9}$/)
      .withMessage('El DNI tiene que tener solo números (7 u 8 dígitos).'),
    body('cuil')
      .optional({ values: 'falsy' })
      .custom(cuilValido)
      .withMessage('El CUIL no es válido. Revisá los números.'),
    body('cuil')
      .optional({ values: 'falsy' })
      .custom((cuil, { req }) => !req.body.dni || cuilCoincideConDni(cuil, req.body.dni))
      .withMessage('El CUIL no coincide con el DNI. Revisá los dos.'),
    body('fechaNacimiento')
      .optional({ values: 'falsy' })
      .isISO8601()
      .withMessage('La fecha de nacimiento no es válida.'),
    body('comoSeEntero').optional({ values: 'falsy' }).isIn(CANALES).withMessage('Opción no válida.'),
    body('restriccionAlimentaria').optional({ values: 'falsy' }).isIn(RESTRICCIONES).withMessage('Opción no válida.'),
    body('restriccionOtra')
      .optional({ values: 'falsy' })
      .isLength({ max: 200 })
      .withMessage('El detalle es demasiado largo.'),
    body('esSocio').optional().isBoolean().withMessage('Valor no válido.'),
    body('monto')
      .optional({ values: 'falsy' })
      .isFloat({ min: 0 })
      .withMessage('El monto tiene que ser un número positivo.'),
  ];
};

const pagoRules = [
  body('accion').isIn(['confirmar', 'rechazar', 'pendiente']).withMessage('Acción no válida.'),
  body('motivo').optional({ values: 'falsy' }).isLength({ max: 500 }).withMessage('El motivo es demasiado largo.'),
  body('notificar').optional().isBoolean().withMessage('Valor no válido.'),
];

const asistenciaRules = [
  body('claseId').notEmpty().withMessage('Falta la clase.'),
  body('presente').isBoolean().withMessage('Valor no válido.'),
];

// Docentes: el listado (solo nombre y organización, para la asistencia) y marcar asistencia
router.get('/capacitaciones/:capacitacionId/inscripciones', requireAuthDocente, accesoCapacitacion, listInscripciones);
router.get('/capacitaciones/:capacitacionId/inscripciones/excel', requireAuth, exportarInscriptos);
router.post(
  '/capacitaciones/:capacitacionId/inscripciones',
  requireAuth,
  datosRules(true),
  validate,
  createInscripcion,
);
router.put(
  '/capacitaciones/:capacitacionId/asistencias',
  requireAuthDocente,
  accesoCapacitacion,
  asistenciaRules,
  validate,
  marcarAsistencia,
);

router.get('/inscripciones/:id', requireAuth, getInscripcion);
router.put('/inscripciones/:id', requireAuth, datosRules(false), validate, updateInscripcion);
router.delete('/inscripciones/:id', requireAuth, deleteInscripcion);
router.post('/inscripciones/:id/pago', requireAuth, pagoRules, validate, cambiarPago);
router.post('/inscripciones/:id/comprobante', requireAuth, recibirArchivo, subirComprobante);
router.get('/inscripciones/:id/comprobante', requireAuth, verComprobante);
router.post('/inscripciones/:id/reenviar', requireAuth, reenviarMail);

export default router;
