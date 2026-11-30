import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  formatearCosto,
  formatearHora,
  formatearModalidad,
  formatearModalidades,
  formatearFechaCorta,
  formatearTamano,
} from '../src/utils/formato.js';

test('formatearCosto muestra "Sin costo" cuando no hay valor', () => {
  assert.equal(formatearCosto(null), 'Sin costo');
  assert.equal(formatearCosto('0.00'), 'Sin costo');
});

test('formatearHora recorta los segundos', () => {
  assert.equal(formatearHora('18:30:00'), '18:30');
});

test('formatearModalidad usa el nombre con tilde', () => {
  assert.equal(formatearModalidad('hibrida'), 'Híbrida');
});

test('formatearModalidades resume las de varias clases', () => {
  assert.equal(formatearModalidades('virtual'), 'Virtual');
  assert.equal(formatearModalidades('presencial,virtual'), 'Combinada');
  assert.equal(formatearModalidades(null), '');
});

test('formatearFechaCorta usa día/mes/año', () => {
  assert.equal(formatearFechaCorta('2026-12-10'), '10/12/2026');
});

test('formatearTamano', () => {
  assert.equal(formatearTamano(500), '500 B');
  assert.equal(formatearTamano(1536), '1,5 KB');
  assert.equal(formatearTamano(5 * 1024 * 1024), '5 MB');
});
