import { test } from 'node:test';
import assert from 'node:assert/strict';
import { inicioDeClase, estaHabilitada } from '../../src/services/notificaciones.service.js';

test('inicioDeClase interpreta fecha y hora en horario de Argentina', () => {
  assert.equal(
    inicioDeClase({ fecha: '2027-03-02', horaInicio: '18:30:00' }).toISOString(),
    '2027-03-02T21:30:00.000Z',
  );
});

test('estaHabilitada: sin costo o pago confirmado', () => {
  assert.equal(estaHabilitada({ estadoPago: 'no_corresponde' }), true);
  assert.equal(estaHabilitada({ estadoPago: 'confirmado' }), true);
  assert.equal(estaHabilitada({ estadoPago: 'pendiente' }), false);
  assert.equal(estaHabilitada({ estadoPago: 'rechazado' }), false);
});
