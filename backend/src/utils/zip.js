import zlib from 'node:zlib';

// Arma un archivo ZIP en memoria, sin compresión (método "stored"): los PDF ya vienen comprimidos,
// así que comprimirlos de nuevo casi no achica y es más lento. Nombres en UTF-8 (tildes y ñ).
// archivos: [{ nombre: 'Carpeta/Archivo.pdf', datos: Buffer }]

const fechaDos = (fecha) => {
  const hora = (fecha.getHours() << 11) | (fecha.getMinutes() << 5) | Math.floor(fecha.getSeconds() / 2);
  const dia = ((fecha.getFullYear() - 1980) << 9) | ((fecha.getMonth() + 1) << 5) | fecha.getDate();
  return { hora, dia };
};

const UTF8 = 0x0800;

export const crearZip = (archivos, fecha = new Date()) => {
  if (archivos.length > 65535) throw new Error('Demasiados archivos para un ZIP.');
  const { hora, dia } = fechaDos(fecha);
  const locales = [];
  const centrales = [];
  let desplazamiento = 0;

  for (const { nombre, datos } of archivos) {
    const nombreBytes = Buffer.from(nombre, 'utf8');
    const crc = zlib.crc32(datos) >>> 0;

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4); // versión necesaria
    local.writeUInt16LE(UTF8, 6);
    local.writeUInt16LE(0, 8); // sin compresión
    local.writeUInt16LE(hora, 10);
    local.writeUInt16LE(dia, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(datos.length, 18);
    local.writeUInt32LE(datos.length, 22);
    local.writeUInt16LE(nombreBytes.length, 26);
    local.writeUInt16LE(0, 28);
    locales.push(local, nombreBytes, datos);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4); // versión que lo creó
    central.writeUInt16LE(20, 6); // versión necesaria
    central.writeUInt16LE(UTF8, 8);
    central.writeUInt16LE(0, 10);
    central.writeUInt16LE(hora, 12);
    central.writeUInt16LE(dia, 14);
    central.writeUInt32LE(crc, 16);
    central.writeUInt32LE(datos.length, 20);
    central.writeUInt32LE(datos.length, 24);
    central.writeUInt16LE(nombreBytes.length, 28);
    // extra, comentario, disco, atributos internos y externos: 0
    central.writeUInt32LE(desplazamiento, 42);
    centrales.push(central, nombreBytes);

    desplazamiento += local.length + nombreBytes.length + datos.length;
  }

  const directorio = Buffer.concat(centrales);
  const fin = Buffer.alloc(22);
  fin.writeUInt32LE(0x06054b50, 0);
  fin.writeUInt16LE(archivos.length, 8);
  fin.writeUInt16LE(archivos.length, 10);
  fin.writeUInt32LE(directorio.length, 12);
  fin.writeUInt32LE(desplazamiento, 16);
  return Buffer.concat([...locales, directorio, fin]);
};

// Nombre de archivo seguro para cualquier sistema (sin / \ : * ? " < > |), y sin repetir dentro del ZIP
export const nombreSeguro = (texto) =>
  String(texto)
    .split('')
    .map((c) => (c.charCodeAt(0) < 32 ? ' ' : c))
    .join('')
    .replace(/[\\/:*?"<>|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 100) || 'archivo';

export const sinRepetir = () => {
  const usados = new Map();
  return (nombre) => {
    const clave = nombre.toLowerCase();
    const veces = (usados.get(clave) || 0) + 1;
    usados.set(clave, veces);
    if (veces === 1) return nombre;
    const punto = nombre.lastIndexOf('.');
    return punto > 0 ? `${nombre.slice(0, punto)} (${veces})${nombre.slice(punto)}` : `${nombre} (${veces})`;
  };
};
