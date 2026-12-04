import { test } from 'node:test';
import assert from 'node:assert/strict';
import zlib from 'node:zlib';
import { crearZip, nombreSeguro, sinRepetir } from '../../src/utils/zip.js';

// Lee el directorio central del ZIP (lo mismo que hacen los programas que lo abren)
const leerZip = (zip) => {
  const fin = zip.length - 22;
  assert.equal(zip.readUInt32LE(fin), 0x06054b50);
  const cantidad = zip.readUInt16LE(fin + 10);
  let p = zip.readUInt32LE(fin + 16);
  const archivos = [];
  for (let i = 0; i < cantidad; i += 1) {
    assert.equal(zip.readUInt32LE(p), 0x02014b50);
    const crc = zip.readUInt32LE(p + 16);
    const tamano = zip.readUInt32LE(p + 24);
    const largoNombre = zip.readUInt16LE(p + 28);
    const local = zip.readUInt32LE(p + 42);
    const nombre = zip.subarray(p + 46, p + 46 + largoNombre).toString('utf8');
    assert.equal(zip.readUInt32LE(local), 0x04034b50);
    const inicio = local + 30 + zip.readUInt16LE(local + 26);
    const datos = zip.subarray(inicio, inicio + tamano);
    assert.equal(zlib.crc32(datos) >>> 0, crc);
    archivos.push({ nombre, datos: datos.toString() });
    p += 46 + largoNombre;
  }
  return archivos;
};

test('crearZip: guarda los archivos con nombres en UTF-8 y CRC correcto', () => {
  const zip = crearZip([
    { nombre: 'Gómez Ñandú.pdf', datos: Buffer.from('uno') },
    { nombre: 'Ventas/López Ana.pdf', datos: Buffer.from('dos dos') },
  ]);
  assert.deepEqual(leerZip(zip), [
    { nombre: 'Gómez Ñandú.pdf', datos: 'uno' },
    { nombre: 'Ventas/López Ana.pdf', datos: 'dos dos' },
  ]);
});

test('crearZip: vacío es un ZIP válido', () => {
  assert.deepEqual(leerZip(crearZip([])), []);
});

test('nombreSeguro y sinRepetir', () => {
  assert.equal(nombreSeguro('Taller: "Ventas" 2/3?'), 'Taller Ventas 2 3');
  assert.equal(nombreSeguro('   '), 'archivo');
  const unico = sinRepetir();
  assert.equal(unico('López Ana.pdf'), 'López Ana.pdf');
  assert.equal(unico('lópez ana.pdf'), 'lópez ana (2).pdf');
  assert.equal(unico('López Ana.pdf'), 'López Ana (3).pdf');
});

test('mailLinksInscripcion: una o varias inscripciones', async () => {
  const { mailLinksInscripcion } = await import('../../src/mails/plantillas.js');
  const una = mailLinksInscripcion({
    nombre: 'Ana',
    inscripciones: [{ capacitacion: 'Ventas <B2B>', desde: '2026-12-09', cancelada: false, url: 'https://x/mi/1' }],
  });
  assert.match(una.texto, /Pediste el link de tu inscripción/);
  assert.match(una.texto, /Ventas <B2B> \(.*9 de diciembre.*\): https:\/\/x\/mi\/1/);
  assert.match(una.html, /Ventas &lt;B2B&gt;/);
  const varias = mailLinksInscripcion({
    nombre: 'Ana',
    inscripciones: [
      { capacitacion: 'A', desde: null, cancelada: true, url: 'https://x/1' },
      { capacitacion: 'B', desde: null, cancelada: false, url: 'https://x/2' },
    ],
  });
  assert.match(varias.texto, /los links de tus inscripciones/);
  assert.match(varias.texto, /- A \(cancelada\): https:\/\/x\/1\n- B: https:\/\/x\/2/);
});
