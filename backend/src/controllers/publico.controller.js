import crypto from 'node:crypto';
import { Capacitacion, Clase, Empresa, Inscripcion, Material, sequelize } from '../models/index.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { httpError } from '../utils/httpError.js';
import { cuilCoincideConDni, cuilValido, soloDigitos } from '../utils/cuit.js';
import { detectarTipo, guardarArchivo, borrarArchivo } from '../utils/archivos.js';
import { montoAPagar, estadoPagoInicial, generarToken } from '../utils/inscripcion.js';
import { empresaParaCuit } from '../services/empresas.service.js';
import { notificarInscripcion, notificarLinksInscripcion } from '../services/notificaciones.service.js';
import { resolverCampos, RESTRICCIONES } from '../utils/camposFormulario.js';
import { MAXIMO_PERSONAS, datosGrupo } from '../services/grupos.service.js';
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
import { estadoEncuesta, responderEncuesta } from '../services/encuestas.service.js';
import { encuestaRequerida } from '../utils/encuesta.js';
import { certificadosDeEmpresa, enviarZip, zipDeCertificados } from '../services/certificadosZip.service.js';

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

// Mensaje si falta un campo obligatorio (para una sola persona, en segunda persona)
const FALTA = {
  telefono: 'Escribí un teléfono.',
  dni: 'Escribí tu DNI.',
  cuil: 'Escribí tu CUIL.',
  fechaNacimiento: 'Completá tu fecha de nacimiento.',
  organizacion: 'Completá el CUIT y el nombre de la organización.',
  cargo: 'Escribí tu cargo.',
  comoSeEntero: 'Contanos cómo te enteraste de la capacitación.',
  restriccionAlimentaria: 'Indicá si tenés alguna restricción alimentaria.',
};

// Para las personas agregadas a un grupo: "Persona 2: falta el DNI."
const FALTA_OTRA = {
  nombre: 'falta el nombre.',
  apellido: 'falta el apellido.',
  email: 'el mail no es válido.',
  telefono: 'falta el teléfono.',
  dni: 'falta el DNI.',
  cuil: 'falta el CUIL.',
  fechaNacimiento: 'falta la fecha de nacimiento.',
  cargo: 'falta el cargo.',
  restriccionAlimentaria: 'falta indicar si tiene alguna restricción alimentaria.',
  restriccionOtra: 'falta detallar la restricción alimentaria.',
};
const FALTA_PRIMERA = {
  nombre: 'Escribí tu nombre.',
  apellido: 'Escribí tu apellido.',
  email: 'Escribí un mail válido.',
  restriccionOtra: 'Contanos cuál es tu restricción alimentaria.',
};

const texto = (valor) => (valor && String(valor).trim() ? String(valor).trim().replace(/\s+/g, ' ') : null);
const MAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CAMPOS_PERSONA = ['telefono', 'dni', 'cuil', 'fechaNacimiento', 'cargo', 'restriccionAlimentaria'];

// Datos de una persona: solo los campos que pide esta capacitación, controlando obligatorios y formato.
// numero: 1 para quien completa el formulario; 2, 3… para las personas agregadas.
export const leerPersona = (datos, campos, numero = 1) => {
  const error = (campo) => {
    if (numero === 1) return httpError(FALTA_PRIMERA[campo] || FALTA[campo] || FALTA_OTRA[campo]);
    return httpError(`Persona ${numero}: ${FALTA_OTRA[campo]}`);
  };
  const p = {
    nombre: texto(datos.nombre),
    apellido: texto(datos.apellido),
    email: texto(datos.email)?.toLowerCase() ?? null,
    telefono: texto(datos.telefono),
    dni: texto(datos.dni),
    cuil: soloDigitos(datos.cuil) || null,
    fechaNacimiento: texto(datos.fechaNacimiento),
    cargo: texto(datos.cargo),
    restriccionAlimentaria: texto(datos.restriccionAlimentaria),
  };
  if (!p.nombre) throw error('nombre');
  if (!p.apellido) throw error('apellido');
  if (!p.email || !MAIL.test(p.email) || p.email.length > 200) throw error('email');

  for (const campo of CAMPOS_PERSONA) {
    const modo = campos[campo];
    if (modo === 'obligatorio' && !p[campo]) throw error(campo);
    if (modo === 'no_pedir') p[campo] = null;
  }

  // Formatos
  const prefijo = numero === 1 ? '' : `Persona ${numero}: `;
  if (p.nombre.length > 100 || p.apellido.length > 100)
    throw httpError(`${prefijo}El nombre o el apellido es demasiado largo.`);
  if (p.dni && !/^\d{7,9}$/.test(p.dni)) {
    throw httpError(`${prefijo}El DNI tiene que tener solo números (7 u 8 dígitos).`);
  }
  if (p.cuil && !cuilValido(p.cuil)) throw httpError(`${prefijo}El CUIL no es válido. Revisá los números.`);
  if (p.cuil && p.dni && !cuilCoincideConDni(p.cuil, p.dni)) {
    throw httpError(`${prefijo}El CUIL no coincide con el DNI. Revisá los dos.`);
  }
  if (p.fechaNacimiento && Number.isNaN(Date.parse(p.fechaNacimiento))) {
    throw httpError(`${prefijo}La fecha de nacimiento no es válida.`);
  }
  if (p.telefono && p.telefono.length > 40) throw httpError(`${prefijo}El teléfono es demasiado largo.`);
  if (p.cargo && p.cargo.length > 120) throw httpError(`${prefijo}El cargo es demasiado largo.`);
  if (p.restriccionAlimentaria && !RESTRICCIONES.includes(p.restriccionAlimentaria)) {
    throw httpError(`${prefijo}Opción de restricción alimentaria no válida.`);
  }

  p.restriccionOtra =
    p.restriccionAlimentaria === 'otra' ? (texto(datos.restriccionOtra)?.slice(0, 200) ?? null) : null;
  if (p.restriccionAlimentaria === 'otra' && !p.restriccionOtra) throw error('restriccionOtra');
  return p;
};

// Organización (una sola vez para todo el formulario) y "¿cómo te enteraste?"
export const leerOrganizacion = (body, campos) => {
  const valores = {
    cuit: soloDigitos(body.cuit) || null,
    organizacion: texto(body.organizacion),
    comoSeEntero: texto(body.comoSeEntero),
  };
  if (campos.organizacion === 'obligatorio' && !(valores.cuit && valores.organizacion)) {
    throw httpError(FALTA.organizacion);
  }
  if (campos.organizacion === 'no_pedir') Object.assign(valores, { cuit: null, organizacion: null });
  // Organización a medias (CUIT sin nombre o al revés): no se puede vincular a una empresa
  if (Boolean(valores.cuit) !== Boolean(valores.organizacion)) throw httpError(FALTA.organizacion);

  if (campos.comoSeEntero === 'obligatorio' && !valores.comoSeEntero) throw httpError(FALTA.comoSeEntero);
  if (campos.comoSeEntero === 'no_pedir') valores.comoSeEntero = null;
  return valores;
};

// Las personas del formulario: el campo "personas" (lista en JSON) o, si no viene, una sola persona
// con los datos sueltos (como enviaba el formulario antes de las inscripciones grupales).
export const leerPersonas = (body, campos) => {
  let lista = [body];
  if (body.personas !== undefined) {
    try {
      lista = typeof body.personas === 'string' ? JSON.parse(body.personas) : body.personas;
    } catch {
      throw httpError('No se pudieron leer los datos de las personas.');
    }
  }
  if (!Array.isArray(lista) || lista.length === 0) throw httpError('Completá los datos de al menos una persona.');
  if (lista.length > MAXIMO_PERSONAS) {
    throw httpError(`Se pueden inscribir hasta ${MAXIMO_PERSONAS} personas por formulario.`);
  }
  const personas = lista.map((datos, i) => leerPersona(datos || {}, campos, i + 1));

  const vistos = new Map();
  personas.forEach((p, i) => {
    if (vistos.has(p.email)) {
      throw httpError(
        `Las personas ${vistos.get(p.email) + 1} y ${i + 1} tienen el mismo mail. Cada persona necesita el suyo.`,
      );
    }
    vistos.set(p.email, i);
  });
  return personas;
};

// Lectura completa de una sola persona (se mantiene por compatibilidad y para las pruebas)
export const leerCampos = (body, campos) => {
  const org = leerOrganizacion(body, campos);
  const { restriccionAlimentaria, restriccionOtra, telefono, dni, cuil, fechaNacimiento, cargo } = leerPersona(
    { nombre: 'x', apellido: 'x', email: 'x@x.com', ...body },
    campos,
  );
  return { ...org, telefono, dni, cuil, fechaNacimiento, cargo, restriccionAlimentaria, restriccionOtra };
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
      const campos = resolverCampos(capacitacion);
      const personas = leerPersonas(b, campos);
      const { cuit, organizacion, comoSeEntero } = leerOrganizacion(b, campos);

      // Cupo: se inscribe todo el grupo o nadie
      if (capacitacion.cupo) {
        const inscriptos = await Inscripcion.count({ where: { capacitacionId: capacitacion.id }, transaction });
        const libres = capacitacion.cupo - inscriptos;
        if (libres <= 0) throw httpError('El cupo de esta capacitación está completo.', 409);
        if (personas.length > libres) {
          throw httpError(
            `Quedan ${libres} ${libres === 1 ? 'lugar' : 'lugares'} y estás inscribiendo a ${personas.length} personas. Quitá ${personas.length - libres} para continuar.`,
            409,
          );
        }
      }

      const repetidas = await Inscripcion.findAll({
        where: { capacitacionId: capacitacion.id, email: personas.map((p) => p.email) },
        attributes: ['email'],
        transaction,
      });
      if (repetidas.length) {
        throw httpError(`Ya hay una inscripción con el mail ${repetidas[0].email} en esta capacitación.`, 409);
      }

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

      // Un solo comprobante para todo el grupo
      if (monto && req.file) claveArchivo = await guardarArchivo(req.file.buffer, 'comprobantes', archivo.ext);

      // Grupo: todas las inscripciones llevan el id de la de quien completó el formulario
      const idPrimera = crypto.randomUUID();
      const grupoId = personas.length > 1 ? idPrimera : null;
      const ahora = new Date();

      const inscripciones = [];
      for (const [i, p] of personas.entries()) {
        inscripciones.push(
          await Inscripcion.create(
            {
              ...(i === 0 ? { id: idPrimera } : {}),
              capacitacionId: capacitacion.id,
              empresaId: empresa?.id ?? null,
              ...p,
              organizacion: verificada ? empresa.nombre : organizacion,
              cuit,
              esSocio,
              monto,
              comoSeEntero,
              comprobantePagoUrl: claveArchivo,
              estadoPago: estadoPagoInicial(monto),
              tokenAcceso: generarToken(crypto.randomBytes(32)),
              consentimientoAt: ahora,
              comparteConOrganizacion: Boolean(empresa),
              grupoId,
            },
            { transaction },
          ),
        );
      }
      return { capacitacion, inscripciones };
    });

    const { capacitacion, inscripciones } = resultado;
    const [primera] = inscripciones;
    // Cada persona recibe su mail en segundo plano: si el correo tarda o falla, la inscripción ya está hecha
    for (const inscripcion of inscripciones) {
      notificarInscripcion(inscripcion.id).catch((error) => console.error('[mail] Inscripción:', error.message));
    }
    const monto = primera.monto ? Number(primera.monto) : null;
    res.status(201).json({
      nombre: primera.nombre,
      email: primera.email,
      personas: inscripciones.map((i) => ({ nombre: i.nombre, apellido: i.apellido, email: i.email })),
      capacitacion: datosPublicos(capacitacion, 0),
      monto,
      total: monto ? monto * inscripciones.length : null,
      estadoPago: primera.estadoPago,
      comprobanteRecibido: Boolean(primera.comprobantePagoUrl),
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
    grupo: await (async () => {
      const g = await datosGrupo(inscripcion);
      return (
        g && { cantidad: g.cantidad, soyResponsable: g.soyResponsable, responsable: g.responsable, total: g.total }
      );
    })(),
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
    encuesta: encuestaPublica(capacitacion, clases, inscripcion, habilitada),
  });
});

// Encuesta en "Mi inscripción": las preguntas solo cuando ya la puede responder
const encuestaPublica = (capacitacion, clases, inscripcion, habilitada) => {
  if (!capacitacion.encuesta) return null;
  const estado = estadoEncuesta(capacitacion, clases);
  const respondida = Boolean(inscripcion.encuestaRespondidaAt);
  const disponible = estado.disponible && habilitada && !respondida;
  return {
    activa: estado.activa,
    disponible,
    desde: estado.desde,
    respondida,
    requerida: encuestaRequerida(capacitacion),
    preguntas: disponible ? capacitacion.encuestaPreguntas : null,
  };
};

export const responderMiEncuesta = asyncHandler(async (req, res) => {
  const inscripcion = await buscarPorToken(req.params.token);
  const { certificado } = await responderEncuesta(inscripcion, req.body.respuestas);
  res.status(201).json({ respondida: true, certificado });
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

// Recuperar los links de "Mi inscripción": la respuesta es siempre la misma, haya o no inscripciones
// con ese mail (así no se puede averiguar quién está inscripto).
export const recuperarMiInscripcion = asyncHandler(async (req, res) => {
  const email = String(req.body.email || '')
    .trim()
    .toLowerCase();
  notificarLinksInscripcion(email).catch((error) => console.error('[mail] Recuperar inscripción:', error.message));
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

// Todos los certificados que la empresa puede ver, en un ZIP (o los de una capacitación, con ?capacitacion=id)
export const zipCertificadosEmpresa = asyncHandler(async (req, res) => {
  const empresa = await empresaDelToken(req.params.token);
  const inscripciones = await certificadosDeEmpresa(empresa.id, {
    soloCompartidos: true,
    capacitacionId: req.query.capacitacion || null,
  });
  enviarZip(res, await zipDeCertificados(inscripciones, { carpetas: true }), `certificados-${empresa.nombre}`);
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
