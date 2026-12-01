import crypto from 'node:crypto';
import { Capacitacion, Clase, Empresa, Inscripcion, Material, sequelize } from '../models/index.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { httpError } from '../utils/httpError.js';
import { soloDigitos } from '../utils/cuit.js';
import { detectarTipo, guardarArchivo, borrarArchivo } from '../utils/archivos.js';
import { montoAPagar, estadoPagoInicial, generarToken } from '../utils/inscripcion.js';
import { empresaParaCuit } from '../services/empresas.service.js';
import { notificarInscripcion } from '../services/notificaciones.service.js';
import { resolverCampos } from '../utils/camposFormulario.js';
import { aRespuesta as materialPublico, enviarArchivo } from './material.controller.js';
import { estaHabilitada } from '../services/notificaciones.service.js';
import { enviarPdf } from './certificado.controller.js';
import { buscarPorCodigo } from '../services/certificados.service.js';
import { normalizarCodigo } from '../utils/certificado.js';
import {
  buscarPorToken as buscarEmpresaPorToken,
  capacitacionesDeEmpresa,
  enviarAcceso,
} from '../services/accesoEmpresas.service.js';

// Lo que ve cualquier persona de una capacitación publicada. El link virtual NO se muestra acá:
// llega solo a las personas inscriptas (por mail y en su acceso personal).
const datosPublicos = (c, inscriptos) => ({
  nombre: c.nombre,
  slug: c.slug,
  temario: c.temario,
  disertantes: c.disertantes,
  exclusivoSocios: c.exclusivoSocios,
  costoSocios: c.costoSocios,
  costoNoSocios: c.costoNoSocios,
  pagoObligatorio: c.pagoObligatorio,
  instruccionesPago: c.instruccionesPago,
  entregaMaterial: c.entregaMaterial,
  entregaCertificado: c.entregaCertificado,
  cupoCompleto: Boolean(c.cupo) && inscriptos >= c.cupo,
  campos: resolverCampos(c),
  clases: c.clases.map((k) => ({
    fecha: k.fecha,
    horaInicio: k.horaInicio,
    horaFin: k.horaFin,
    modalidad: k.modalidad,
    lugar: k.lugar,
    tema: k.tema,
    disertante: k.disertante,
  })),
});

const buscarPublicada = async (slug, opciones = {}) => {
  const capacitacion = await Capacitacion.findOne({
    where: { slug, estado: 'publicada' },
    include: [{ model: Clase, as: 'clases' }],
    order: [
      [{ model: Clase, as: 'clases' }, 'fecha', 'ASC'],
      [{ model: Clase, as: 'clases' }, 'horaInicio', 'ASC'],
    ],
    ...opciones,
  });
  if (!capacitacion) throw httpError('Esta capacitación no está disponible para inscribirse.', 404);
  return capacitacion;
};

export const getCapacitacionPublica = asyncHandler(async (req, res) => {
  const capacitacion = await buscarPublicada(req.params.slug);
  const inscriptos = await Inscripcion.count({ where: { capacitacionId: capacitacion.id } });
  res.json(datosPublicos(capacitacion, inscriptos));
});

// Busca una organización por CUIT para completar el formulario. Solo con el CUIT exacto.
export const buscarEmpresaPorCuit = asyncHandler(async (req, res) => {
  const cuit = soloDigitos(req.params.cuit);
  const empresa = cuit.length === 11 ? await Empresa.findOne({ where: { cuit } }) : null;
  // Una empresa creada desde otra inscripción y todavía sin revisar no cuenta como socia
  if (!empresa) return res.json({ encontrada: false });
  res.json({ encontrada: true, nombre: empresa.nombre, esSocia: empresa.esSocia && !empresa.pendienteRevision });
});

// Mensaje si falta un campo obligatorio
const FALTA = {
  telefono: 'Escribí un teléfono.',
  dni: 'Escribí tu DNI.',
  fechaNacimiento: 'Completá tu fecha de nacimiento.',
  organizacion: 'Completá el CUIT y el nombre de la organización.',
  cargo: 'Escribí tu cargo.',
  comoSeEntero: 'Contanos cómo te enteraste de la capacitación.',
  restriccionAlimentaria: 'Indicá si tenés alguna restricción alimentaria.',
};

const texto = (valor) => (valor && String(valor).trim() ? String(valor).trim().replace(/\s+/g, ' ') : null);

// Toma del formulario solo los campos que pide esta capacitación y controla los obligatorios.
// Los que no se piden quedan vacíos aunque lleguen con algún valor.
export const leerCampos = (body, campos) => {
  const valores = {
    telefono: texto(body.telefono),
    dni: texto(body.dni),
    fechaNacimiento: texto(body.fechaNacimiento),
    cargo: texto(body.cargo),
    comoSeEntero: texto(body.comoSeEntero),
    restriccionAlimentaria: texto(body.restriccionAlimentaria),
    cuit: soloDigitos(body.cuit) || null,
    organizacion: texto(body.organizacion),
  };
  for (const [campo, modo] of Object.entries(campos)) {
    const presente = campo === 'organizacion' ? valores.cuit && valores.organizacion : valores[campo];
    if (modo === 'obligatorio' && !presente) throw httpError(FALTA[campo]);
    if (modo === 'no_pedir') {
      if (campo === 'organizacion') Object.assign(valores, { cuit: null, organizacion: null });
      else valores[campo] = null;
    }
  }
  // Organización a medias (CUIT sin nombre o al revés): no se puede vincular a una empresa
  if (Boolean(valores.cuit) !== Boolean(valores.organizacion)) throw httpError(FALTA.organizacion);

  valores.restriccionOtra = valores.restriccionAlimentaria === 'otra' ? texto(body.restriccionOtra) : null;
  if (valores.restriccionAlimentaria === 'otra' && !valores.restriccionOtra) {
    throw httpError('Contanos cuál es tu restricción alimentaria.');
  }
  return valores;
};

export const crearInscripcion = asyncHandler(async (req, res) => {
  const b = req.body;

  // Campo trampa: invisible para las personas, solo lo completan los robots
  if (b.sitioWeb) throw httpError('No se pudo procesar la inscripción.');

  // El archivo se revisa antes de abrir la transacción
  let archivo = null;
  if (req.file) {
    archivo = detectarTipo(req.file.buffer);
    if (!archivo) throw httpError('El comprobante tiene que ser un PDF o una imagen (JPG, PNG o WEBP).');
  }

  let claveArchivo = null;
  try {
    const resultado = await sequelize.transaction(async (transaction) => {
      // Se bloquea la fila de la capacitación: dos inscripciones al mismo tiempo no pueden pasarse del cupo
      const capacitacion = await buscarPublicada(req.params.slug, { transaction, lock: transaction.LOCK.UPDATE });

      const email = b.email.trim().toLowerCase();
      const inscriptos = await Inscripcion.count({ where: { capacitacionId: capacitacion.id }, transaction });
      if (capacitacion.cupo && inscriptos >= capacitacion.cupo) {
        throw httpError('El cupo de esta capacitación está completo.', 409);
      }
      if (await Inscripcion.findOne({ where: { capacitacionId: capacitacion.id, email }, transaction })) {
        throw httpError('Ya hay una inscripción con ese mail en esta capacitación.', 409);
      }

      const datos = leerCampos(b, resolverCampos(capacitacion));
      const { cuit, organizacion } = datos;
      const empresa = cuit ? await empresaParaCuit({ cuit, organizacion }, transaction) : null;

      // Empresa ya verificada: manda lo que diga la base. Empresa nueva o a revisar: lo que declaró la persona.
      // Sin organización (el formulario no la pide): no es socio, y el precio es el mismo para todos.
      const verificada = empresa && !empresa.pendienteRevision;
      const esSocio = verificada ? empresa.esSocia : Boolean(empresa) && (b.esSocio === 'true' || b.esSocio === true);

      if (capacitacion.exclusivoSocios && !esSocio) {
        throw httpError('Esta capacitación es exclusiva para socios del CCIRR.', 403);
      }

      const monto = montoAPagar(capacitacion, esSocio);
      if (monto && capacitacion.pagoObligatorio && !req.file) {
        throw httpError('Para inscribirte tenés que adjuntar el comprobante de pago.');
      }

      if (monto && req.file) claveArchivo = await guardarArchivo(req.file.buffer, 'comprobantes', archivo.ext);

      const inscripcion = await Inscripcion.create(
        {
          capacitacionId: capacitacion.id,
          empresaId: empresa?.id ?? null,
          nombre: b.nombre.trim(),
          apellido: b.apellido.trim(),
          organizacion: verificada ? empresa.nombre : organizacion,
          cuit,
          cargo: datos.cargo,
          dni: datos.dni,
          fechaNacimiento: datos.fechaNacimiento,
          telefono: datos.telefono,
          email,
          esSocio,
          monto,
          comoSeEntero: datos.comoSeEntero,
          restriccionAlimentaria: datos.restriccionAlimentaria,
          restriccionOtra: datos.restriccionOtra,
          comprobantePagoUrl: claveArchivo,
          estadoPago: estadoPagoInicial(monto),
          tokenAcceso: generarToken(crypto.randomBytes(32)),
          consentimientoAt: new Date(),
          comparteConOrganizacion: Boolean(empresa),
        },
        { transaction },
      );

      return { capacitacion, inscripcion };
    });

    const { capacitacion, inscripcion } = resultado;
    // El mail sale en segundo plano: si el servidor de correo tarda o falla, la inscripción ya está hecha
    notificarInscripcion(inscripcion.id).catch((error) => console.error('[mail] Inscripción:', error.message));
    res.status(201).json({
      nombre: inscripcion.nombre,
      email: inscripcion.email,
      capacitacion: datosPublicos(capacitacion, 0),
      monto: inscripcion.monto,
      estadoPago: inscripcion.estadoPago,
      comprobanteRecibido: Boolean(inscripcion.comprobantePagoUrl),
    });
  } catch (error) {
    // Si algo falló después de guardar el archivo, se borra para no dejar comprobantes sueltos
    await borrarArchivo(claveArchivo).catch(() => {});
    throw error;
  }
});

// ---------- Mi inscripción (con el token personal que llega por mail) ----------

const buscarPorToken = async (token) => {
  const inscripcion = /^[a-f0-9]{64}$/.test(token)
    ? await Inscripcion.findOne({ where: { tokenAcceso: token } })
    : null;
  if (!inscripcion) throw httpError('No encontramos esta inscripción. Revisá que el link esté completo.', 404);
  return inscripcion;
};

export const getMiInscripcion = asyncHandler(async (req, res) => {
  const inscripcion = await buscarPorToken(req.params.token);
  const capacitacion = await Capacitacion.findByPk(inscripcion.capacitacionId);
  const clases = await Clase.findAll({
    where: { capacitacionId: capacitacion.id },
    order: [
      ['fecha', 'ASC'],
      ['horaInicio', 'ASC'],
    ],
  });
  const habilitada = estaHabilitada(inscripcion);
  // Si hay material (aunque todavía no lo pueda ver, para avisarle que se habilita con el pago)
  const hayMaterial = (await Material.count({ where: { capacitacionId: capacitacion.id } })) > 0;
  const materiales = habilitada
    ? await Material.findAll({
        where: { capacitacionId: capacitacion.id },
        order: [
          ['createdAt', 'ASC'],
          ['titulo', 'ASC'],
        ],
      })
    : [];

  res.json({
    nombre: inscripcion.nombre,
    apellido: inscripcion.apellido,
    email: inscripcion.email,
    estadoPago: inscripcion.estadoPago,
    monto: inscripcion.monto,
    motivoRechazo: inscripcion.motivoRechazo,
    comprobanteRecibido: Boolean(inscripcion.comprobantePagoUrl),
    habilitada,
    hayMaterial,
    capacitacion: {
      nombre: capacitacion.nombre,
      estado: capacitacion.estado,
      disertantes: capacitacion.disertantes,
      instruccionesPago: inscripcion.estadoPago === 'no_corresponde' ? null : capacitacion.instruccionesPago,
      entregaMaterial: capacitacion.entregaMaterial,
      entregaCertificado: capacitacion.entregaCertificado,
    },
    // El link virtual solo para inscripciones habilitadas
    clases: clases.map((c) => ({
      fecha: c.fecha,
      horaInicio: c.horaInicio,
      horaFin: c.horaFin,
      modalidad: c.modalidad,
      lugar: c.lugar,
      tema: c.tema,
      linkVirtual: habilitada ? c.linkVirtual : null,
    })),
    materiales: materiales.map(materialPublico),
    certificado: inscripcion.codigoCertificado
      ? { codigo: inscripcion.codigoCertificado, emitidoAt: inscripcion.certificadoEmitidoAt }
      : null,
  });
});

export const descargarMiCertificado = asyncHandler(async (req, res) => {
  const inscripcion = await buscarPorToken(req.params.token);
  if (!inscripcion.codigoCertificado) throw httpError('Tu certificado todavía no está disponible.', 404);
  const capacitacion = await Capacitacion.findByPk(inscripcion.capacitacionId);
  await enviarPdf(res, capacitacion, inscripcion, { descarga: true });
});

// Validación pública de un certificado: muestra lo justo para comprobar que es auténtico
export const validarCertificado = asyncHandler(async (req, res) => {
  const codigo = normalizarCodigo(req.params.codigo);
  const inscripcion = /^CCIRR-\d{2}-[A-Z0-9]{6}$/.test(codigo) ? await buscarPorCodigo(codigo) : null;
  if (!inscripcion) return res.json({ valido: false, codigo });
  const clases = await Clase.findAll({
    where: { capacitacionId: inscripcion.capacitacionId },
    attributes: ['fecha'],
    order: [['fecha', 'ASC']],
  });
  res.json({
    valido: true,
    codigo,
    nombre: `${inscripcion.nombre} ${inscripcion.apellido}`,
    capacitacion: inscripcion.Capacitacion.nombre,
    desde: clases[0]?.fecha ?? null,
    hasta: clases.at(-1)?.fecha ?? null,
    emitidoAt: inscripcion.certificadoEmitidoAt,
  });
});

export const descargarMiMaterial = asyncHandler(async (req, res) => {
  const inscripcion = await buscarPorToken(req.params.token);
  if (!estaHabilitada(inscripcion)) throw httpError('El material se habilita cuando se confirma el pago.', 403);
  const material = await Material.findOne({
    where: { id: req.params.materialId, capacitacionId: inscripcion.capacitacionId, tipo: 'archivo' },
  });
  if (!material) throw httpError('Material no encontrado.', 404);
  enviarArchivo(res, material);
});

// ---------- Acceso de empresas ----------

// Pedido del link desde la página pública. La respuesta es siempre la misma, exista o no el mail,
// para que no se pueda averiguar qué empresas están cargadas.
export const solicitarAccesoEmpresa = asyncHandler(async (req, res) => {
  const email = String(req.body.email || '')
    .trim()
    .toLowerCase();
  const empresas = await Empresa.findAll({ where: { emailContacto: email }, attributes: ['id'] });
  for (const e of empresas) {
    enviarAcceso(e.id).catch((error) => console.error('[mail] Acceso empresa:', error.message));
  }
  res.status(202).json({ ok: true });
});

const empresaDelToken = async (token) => {
  const empresa = await buscarEmpresaPorToken(token);
  if (!empresa) throw httpError('Este link de acceso no es válido o fue renovado. Pedí uno nuevo.', 404);
  return empresa;
};

export const getPortalEmpresa = asyncHandler(async (req, res) => {
  const empresa = await empresaDelToken(req.params.token);
  res.json({ empresa: { nombre: empresa.nombre }, capacitaciones: await capacitacionesDeEmpresa(empresa) });
});

export const descargarCertificadoEmpresa = asyncHandler(async (req, res) => {
  const empresa = await empresaDelToken(req.params.token);
  const inscripcion = await Inscripcion.findOne({
    where: { id: req.params.inscripcionId, empresaId: empresa.id, comparteConOrganizacion: true },
  });
  if (!inscripcion?.codigoCertificado) throw httpError('Certificado no disponible.', 404);
  const capacitacion = await Capacitacion.findByPk(inscripcion.capacitacionId);
  await enviarPdf(res, capacitacion, inscripcion, { descarga: true });
});
