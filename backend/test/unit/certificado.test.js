import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  generarCodigo,
  duracionTotal,
  textoDuracion,
  textoPeriodo,
  fechaTexto,
  resolverCertificado,
} from '../../src/utils/certificado.js';

test('generarCodigo tiene el formato esperado', () => {
  const codigo = generarCodigo(new Date('2026-12-01T12:00:00Z'));
  assert.match(codigo, /^CCIRR-26-[A-HJ-NP-Z2-9]{6}$/);
  assert.notEqual(generarCodigo(), generarCodigo());
});

test('duración total y su texto', () => {
  const clases = [
    { horaInicio: '18:30:00', horaFin: '20:30:00' },
    { horaInicio: '09:00', horaFin: '10:30' },
  ];
  assert.equal(duracionTotal(clases), 210);
  assert.equal(textoDuracion(210), '3 horas y 30 minutos');
  assert.equal(textoDuracion(60), '1 hora');
  assert.equal(textoDuracion(45), '45 minutos');
  assert.equal(duracionTotal([{ horaInicio: '18:00', horaFin: null }]), null);
});

test('período en texto', () => {
  assert.equal(fechaTexto('2027-03-02'), '2 de marzo de 2027');
  assert.equal(textoPeriodo([{ fecha: '2027-03-02' }]), 'el 2 de marzo de 2027');
  assert.equal(
    textoPeriodo([{ fecha: '2027-03-30' }, { fecha: '2027-03-02' }]),
    'entre el 2 de marzo y el 30 de marzo de 2027',
  );
  assert.equal(
    textoPeriodo([{ fecha: '2026-12-15' }, { fecha: '2027-01-12' }]),
    'entre el 15 de diciembre de 2026 y el 12 de enero de 2027',
  );
});

test('resolverCertificado: por defecto o según la configuración, en orden', () => {
  const firmantes = [
    { id: 'a', porDefecto: true },
    { id: 'b', porDefecto: false },
  ];
  const logos = [{ id: 'x' }];
  assert.deepEqual(
    resolverCertificado({ certificadoConfig: null }, firmantes, logos).firmantes.map((f) => f.id),
    ['a'],
  );
  const r = resolverCertificado(
    { certificadoConfig: { firmantes: ['b', 'a', 'borrado'], logos: ['x'] } },
    firmantes,
    logos,
  );
  assert.deepEqual(
    r.firmantes.map((f) => f.id),
    ['b', 'a'],
  );
  assert.deepEqual(
    r.logos.map((l) => l.id),
    ['x'],
  );
});

test('textoDiasDelMes: como en los modelos UNRaf y CAME', async () => {
  const { textoDiasDelMes } = await import('../../src/utils/certificado.js');
  assert.equal(textoDiasDelMes('2026-11-25'), 'a los 25 días del mes de noviembre de 2026');
  assert.equal(textoDiasDelMes('2026-10-29', { conArticulo: true }), 'a los 29 días del mes de octubre del 2026');
  assert.equal(textoDiasDelMes('2026-12-01'), 'al primer día del mes de diciembre de 2026');
});

test('textoModalidad según las clases', async () => {
  const { textoModalidad } = await import('../../src/utils/certificado.js');
  assert.equal(textoModalidad([{ modalidad: 'presencial' }, {}]), 'presencial');
  assert.equal(textoModalidad([{ modalidad: 'virtual' }]), 'virtual');
  assert.equal(textoModalidad([{ modalidad: 'virtual' }, { modalidad: 'presencial' }]), 'híbrido');
  assert.equal(textoModalidad([{ modalidad: 'hibrida' }]), 'híbrido');
});

test('resolverCertificado: modelo elegido, o general si falta o no existe', async () => {
  const { resolverCertificado } = await import('../../src/utils/certificado.js');
  assert.equal(resolverCertificado({ certificadoConfig: null }, [], []).modelo, 'general');
  assert.equal(resolverCertificado({ certificadoConfig: { modelo: 'unraf' } }, [], []).modelo, 'unraf');
  assert.equal(resolverCertificado({ certificadoConfig: { modelo: 'otro' } }, [], []).modelo, 'general');
  assert.equal(resolverCertificado({ certificadoConfig: { firmantes: [] } }, [], []).modelo, 'general');
});

test('generarCertificadoPdf: arma un PDF con cada modelo', async () => {
  const { PassThrough } = await import('node:stream');
  const { generarCertificadoPdf } = await import('../../src/services/certificadoPdf.service.js');
  for (const modelo of ['general', 'unraf', 'came']) {
    const salida = new PassThrough();
    const partes = [];
    salida.on('data', (p) => partes.push(p));
    const fin = new Promise((ok) => salida.on('end', ok));
    generarCertificadoPdf(
      {
        modelo,
        nombre: 'Ana',
        apellido: 'Gómez',
        codigo: 'CCIRR-26-AAAAAA',
        urlValidacion: 'https://x/validar/CCIRR-26-AAAAAA',
        capacitacion: { nombre: 'Ventas' },
        clases: [{ fecha: '2026-11-20', horaInicio: '18:00', horaFin: '21:00', modalidad: 'presencial' }],
        firmantes: [{ nombre: 'Uno', cargo: 'Presidente' }],
        logos: [],
      },
      salida,
    );
    await fin;
    const pdf = Buffer.concat(partes);
    assert.equal(pdf.subarray(0, 5).toString(), '%PDF-', modelo);
    assert.ok(pdf.length > 5000, modelo);
  }
});
