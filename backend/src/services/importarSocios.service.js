import ExcelJS from 'exceljs';
import { Empresa, sequelize } from '../models/index.js';
import { cuitValido, soloDigitos } from '../utils/cuit.js';
import { httpError } from '../utils/httpError.js';

// Importación del padrón de socios desde Excel.
// Columnas: CUIT y Empresa (obligatorias), Rubro y Email (opcionales). Cada fila queda como empresa socia:
// - si el CUIT ya está cargado, se actualiza esa empresa (las celdas vacías no borran lo que ya había);
// - si no, y hay una empresa sin CUIT con el mismo nombre, se le completa el CUIT;
// - si no, se crea.
// Nunca borra empresas ni les quita la condición de socia: un Excel nuevo solo suma o actualiza.

export const MAXIMO_FILAS = 5000;

// "Razón social" → "razon social": para comparar encabezados y nombres sin mayúsculas, tildes ni espacios de más
export const normalizar = (texto) =>
  String(texto ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();

const ENCABEZADOS = {
  cuit: ['cuit', 'c.u.i.t.', 'cuit empresa', 'nro de cuit', 'numero de cuit'],
  nombre: ['empresa', 'razon social', 'nombre', 'nombre de la empresa', 'socio', 'denominacion'],
  rubro: ['rubro', 'actividad', 'sector'],
  email: ['email', 'e-mail', 'mail', 'correo', 'correo electronico', 'mail de contacto', 'email de contacto'],
};

const columnaDe = (encabezado) => {
  const texto = normalizar(encabezado);
  return Object.keys(ENCABEZADOS).find((campo) => ENCABEZADOS[campo].includes(texto)) || null;
};

// El texto de una celda, sea número, fórmula, link o texto con formato
const textoCelda = (valor) => {
  if (valor === null || valor === undefined) return '';
  if (typeof valor === 'number') return Number.isInteger(valor) ? String(valor) : String(Math.round(valor));
  if (valor instanceof Date) return '';
  if (typeof valor === 'object') {
    if ('result' in valor) return textoCelda(valor.result);
    if ('text' in valor) return textoCelda(valor.text);
    if (Array.isArray(valor.richText)) return valor.richText.map((r) => r.text).join('');
    return '';
  }
  return String(valor).trim();
};

const espacios = (texto) => texto.replace(/\s+/g, ' ').trim();
const mailValido = (mail) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail) && mail.length <= 200;

// Lee el Excel: busca la fila de encabezados en las primeras 10 y devuelve las filas con datos
export const leerPlanilla = async (buffer) => {
  const libro = new ExcelJS.Workbook();
  try {
    await libro.xlsx.load(buffer);
  } catch {
    throw httpError('No se pudo leer el archivo. Tiene que ser un Excel (.xlsx).');
  }
  const hoja = libro.worksheets[0];
  if (!hoja) throw httpError('El Excel no tiene hojas.');

  let filaEncabezados = null;
  let columnas = {};
  for (let n = 1; n <= Math.min(10, hoja.rowCount) && !filaEncabezados; n += 1) {
    const encontradas = {};
    hoja.getRow(n).eachCell((celda, col) => {
      const campo = columnaDe(textoCelda(celda.value));
      if (campo && !encontradas[campo]) encontradas[campo] = col;
    });
    if (encontradas.cuit || encontradas.nombre) {
      filaEncabezados = n;
      columnas = encontradas;
    }
  }
  if (!columnas.cuit || !columnas.nombre) {
    throw httpError(
      'No encontré las columnas obligatorias. La primera fila tiene que tener los títulos «CUIT» y «Empresa» (y si querés, «Rubro» y «Email»).',
    );
  }

  const filas = [];
  for (let n = filaEncabezados + 1; n <= hoja.rowCount; n += 1) {
    const fila = hoja.getRow(n);
    const dato = (campo) => (columnas[campo] ? espacios(textoCelda(fila.getCell(columnas[campo]).value)) : '');
    const datos = { fila: n, cuit: dato('cuit'), nombre: dato('nombre'), rubro: dato('rubro'), email: dato('email') };
    if (!datos.cuit && !datos.nombre && !datos.rubro && !datos.email) continue; // fila vacía
    filas.push(datos);
  }
  if (!filas.length) throw httpError('El Excel no tiene socios cargados debajo de los títulos.');
  if (filas.length > MAXIMO_FILAS) {
    throw httpError(`El Excel tiene ${filas.length} filas: el máximo por importación es ${MAXIMO_FILAS}.`);
  }
  return filas;
};

/**
 * Decide qué pasa con cada fila, sin tocar la base (sirve para la vista previa y para importar).
 * existentes: [{ id, nombre, cuit, rubro, emailContacto, esSocia, pendienteRevision }]
 * Devuelve { crear, actualizar, sinCambios, errores, advertencias }.
 */
export const analizarFilas = (filas, existentes) => {
  const porCuit = new Map(existentes.filter((e) => e.cuit).map((e) => [e.cuit, e]));
  const porNombre = new Map(existentes.map((e) => [normalizar(e.nombre), e]));
  const resultado = { crear: [], actualizar: [], sinCambios: [], errores: [], advertencias: [] };
  const cuitsVistos = new Map();
  const nombresVistos = new Map();
  // Nombres que van a quedar ocupados por empresas del archivo (nuevas o renombradas)
  const nombresTomados = new Map();

  for (const f of filas) {
    const error = (mensaje) => resultado.errores.push({ fila: f.fila, cuit: f.cuit, nombre: f.nombre, mensaje });
    const cuit = soloDigitos(f.cuit);
    if (!f.cuit) {
      error('Falta el CUIT.');
      continue;
    }
    if (!cuitValido(cuit)) {
      error('El CUIT no es válido.');
      continue;
    }
    if (!f.nombre) {
      error('Falta el nombre de la empresa.');
      continue;
    }
    if (f.nombre.length > 200) {
      error('El nombre de la empresa es demasiado largo.');
      continue;
    }
    if (cuitsVistos.has(cuit)) {
      error(`El CUIT está repetido en el Excel (fila ${cuitsVistos.get(cuit)}).`);
      continue;
    }
    const claveNombre = normalizar(f.nombre);
    if (nombresVistos.has(claveNombre)) {
      error(`El nombre está repetido en el Excel con otro CUIT (fila ${nombresVistos.get(claveNombre)}).`);
      continue;
    }
    cuitsVistos.set(cuit, f.fila);
    nombresVistos.set(claveNombre, f.fila);

    let email = f.email.toLowerCase();
    if (email && !mailValido(email)) {
      resultado.advertencias.push({
        fila: f.fila,
        nombre: f.nombre,
        mensaje: `El mail «${f.email}» no es válido: se importa sin mail.`,
      });
      email = '';
    }
    const rubro = f.rubro.slice(0, 120);

    // La empresa que corresponde: por CUIT, o una sin CUIT con el mismo nombre
    let empresa = porCuit.get(cuit);
    const sinCuitMismoNombre = porNombre.get(claveNombre);
    if (!empresa && sinCuitMismoNombre && !sinCuitMismoNombre.cuit) empresa = sinCuitMismoNombre;

    // El nombre no puede quedar igual al de otra empresa
    const duenoNombre = porNombre.get(claveNombre);
    const otraConEseNombre = duenoNombre && (!empresa || duenoNombre.id !== empresa.id) ? duenoNombre : null;
    if (otraConEseNombre) {
      error(
        `Ya hay otra empresa con el nombre «${otraConEseNombre.nombre}»${otraConEseNombre.cuit ? ' y otro CUIT' : ''}. Revisá cuál es la correcta.`,
      );
      continue;
    }
    if (nombresTomados.has(claveNombre)) {
      error('Otra fila del Excel deja a una empresa con este mismo nombre.');
      continue;
    }

    if (!empresa) {
      resultado.crear.push({
        fila: f.fila,
        datos: { cuit, nombre: f.nombre, rubro: rubro || null, emailContacto: email || null },
      });
      nombresTomados.set(claveNombre, f.fila);
      continue;
    }

    // Empresa existente: queda socia y revisada; los datos del Excel reemplazan, las celdas vacías no borran
    const cambios = {};
    if (empresa.cuit !== cuit) cambios.cuit = cuit;
    if (empresa.nombre !== f.nombre) cambios.nombre = f.nombre;
    if (rubro && empresa.rubro !== rubro) cambios.rubro = rubro;
    if (email && empresa.emailContacto !== email) cambios.emailContacto = email;
    if (!empresa.esSocia) cambios.esSocia = true;
    if (empresa.pendienteRevision) cambios.pendienteRevision = false;
    if (cambios.nombre) nombresTomados.set(claveNombre, f.fila);

    if (Object.keys(cambios).length) {
      resultado.actualizar.push({ fila: f.fila, id: empresa.id, nombreActual: empresa.nombre, cambios });
    } else {
      resultado.sinCambios.push({ fila: f.fila, nombre: empresa.nombre });
    }
  }
  return resultado;
};

const existentes = (transaction) =>
  Empresa.findAll({
    attributes: ['id', 'nombre', 'cuit', 'rubro', 'emailContacto', 'esSocia', 'pendienteRevision'],
    raw: true,
    transaction,
  });

// Vista previa (confirmar = false) o importación (confirmar = true). Solo se guardan las filas sin errores.
export const importarSocios = async (buffer, { confirmar = false } = {}) => {
  const filas = await leerPlanilla(buffer);
  if (!confirmar) return { filas: filas.length, ...analizarFilas(filas, await existentes()) };

  return sequelize.transaction(async (transaction) => {
    // Se analiza de nuevo dentro de la transacción: la base pudo cambiar desde la vista previa
    const plan = analizarFilas(filas, await existentes(transaction));
    // Primero los renombres que liberan nombres, después las altas (el nombre es único en la base)
    for (const a of plan.actualizar) {
      await Empresa.update(a.cambios, { where: { id: a.id }, transaction });
    }
    if (plan.crear.length) {
      await Empresa.bulkCreate(
        plan.crear.map((c) => ({ ...c.datos, esSocia: true, pendienteRevision: false })),
        { transaction },
      );
    }
    return { filas: filas.length, importado: true, ...plan };
  });
};

// Planilla modelo para descargar: solo los títulos (sin ejemplos, para que no se importen por error)
export const planillaModelo = () => {
  const libro = new ExcelJS.Workbook();
  libro.creator = 'CCIRR Capacitaciones';
  const hoja = libro.addWorksheet('Socios', { views: [{ state: 'frozen', ySplit: 1 }] });
  hoja.columns = [
    { header: 'CUIT', key: 'cuit', width: 16 },
    { header: 'Empresa', key: 'nombre', width: 40 },
    { header: 'Rubro', key: 'rubro', width: 24 },
    { header: 'Email', key: 'email', width: 32 },
  ];
  // CUIT como texto, para que Excel no lo muestre en notación científica
  hoja.getColumn('cuit').numFmt = '@';
  const encabezado = hoja.getRow(1);
  encabezado.font = { bold: true, color: { argb: 'FFFFFFFF' } };
  encabezado.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF00523F' } };
  return libro;
};
