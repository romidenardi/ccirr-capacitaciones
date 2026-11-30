import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fechaHora, TIPOS_MAIL, ESTADOS_MAIL } from '../src/utils/mails.js';

test('fechaHora muestra la hora de Argentina', () => {
  assert.match(fechaHora('2026-11-30T18:05:00.000Z'), /30\/11.*15:05/);
});

test('hay texto para cada tipo y estado de mail', () => {
  for (const t of ['inscripcion', 'pago_confirmado', 'pago_rechazado', 'recordatorio', 'usuario', 'prueba']) {
    assert.ok(TIPOS_MAIL[t]);
  }
  for (const e of ['enviado', 'pendiente', 'error']) assert.ok(ESTADOS_MAIL[e].texto);
});
