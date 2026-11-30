import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mailInscripcion, mailPagoRechazado, mailRecordatorio } from '../../src/mails/plantillas.js';
import { escapar, fechaLarga } from '../../src/mails/formato.js';

const capacitacion = { nombre: 'Liderazgo <b>comercial</b>', instruccionesPago: 'Alias: CCIRR.CAPACITA' };
const clases = [
  { fecha: '2027-03-02', horaInicio: '18:30:00', horaFin: '20:30:00', modalidad: 'presencial', lugar: 'Salón CCIRR' },
  { fecha: '2027-03-09', horaInicio: '18:30:00', modalidad: 'virtual', linkVirtual: 'https://meet.google.com/abc' },
];

test('fechaLarga y escapar', () => {
  assert.equal(fechaLarga('2027-03-02'), 'martes, 2 de marzo');
  assert.equal(escapar('<script>"x"'), '&lt;script&gt;&quot;x&quot;');
});

test('la confirmación sin pago no muestra el link virtual y avisa que llega después', () => {
  const insc = { nombre: 'Ana', estadoPago: 'pendiente', monto: '15000.00', comprobantePagoUrl: null };
  const m = mailInscripcion({ inscripcion: insc, capacitacion, clases, habilitada: false });
  assert.ok(!m.html.includes('meet.google.com'));
  assert.ok(m.texto.includes('cuando confirmemos el pago'));
  assert.ok(m.texto.includes('Alias: CCIRR.CAPACITA'));
  assert.ok(m.html.includes('Liderazgo &lt;b&gt;comercial&lt;/b&gt;'), 'escapa los datos');
});

test('la confirmación habilitada incluye el link virtual', () => {
  const insc = { nombre: 'Ana', estadoPago: 'no_corresponde', monto: null };
  const m = mailInscripcion({ inscripcion: insc, capacitacion, clases, habilitada: true });
  assert.ok(m.html.includes('https://meet.google.com/abc'));
  assert.ok(!m.texto.includes('pendiente'));
});

test('el rechazo incluye el motivo', () => {
  const insc = { nombre: 'Ana', monto: '15000.00', motivoRechazo: 'Falta el número de operación' };
  assert.ok(mailPagoRechazado({ inscripcion: insc, capacitacion }).texto.includes('Falta el número de operación'));
});

test('el recordatorio dice qué clase es', () => {
  const insc = { nombre: 'Ana', estadoPago: 'confirmado' };
  const m = mailRecordatorio({
    inscripcion: insc,
    capacitacion,
    clase: clases[1],
    numero: 2,
    total: 2,
    habilitada: true,
  });
  assert.match(m.asunto, /clase 2 de/);
  assert.ok(m.texto.includes('https://meet.google.com/abc'));
});
