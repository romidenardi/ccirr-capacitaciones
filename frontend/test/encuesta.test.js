import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  aEditor,
  aEnvio,
  cambiarTipo,
  decimal,
  mover,
  porcentaje,
  preguntaVacia,
  preguntasSugeridas,
} from '../src/utils/encuesta.js';

test('preguntaVacia: texto libre opcional, opción única con dos opciones', () => {
  assert.equal(preguntaVacia('texto').obligatoria, false);
  assert.equal(preguntaVacia('puntaje').obligatoria, true);
  assert.deepEqual(preguntaVacia('opcion').opciones, ['', '']);
  assert.notEqual(preguntaVacia()._clave, preguntaVacia()._clave);
});

test('preguntasSugeridas: seis preguntas válidas', () => {
  const p = preguntasSugeridas();
  assert.equal(p.length, 6);
  assert.ok(p.every((x) => x.texto));
  assert.deepEqual(p.find((x) => x.tipo === 'opcion').opciones, ['Corta', 'Adecuada', 'Larga']);
});

test('aEnvio: quita claves y limpia opciones', () => {
  const editor = aEditor([
    { id: 'a', tipo: 'opcion', texto: ' Formato ', obligatoria: true, opciones: ['Presencial', ' ', 'Virtual '] },
    { id: 'b', tipo: 'sino', texto: 'Recomendarías', obligatoria: false },
  ]);
  assert.equal(editor[0]._clave, 'a');
  assert.deepEqual(editor[1].opciones, []);
  assert.deepEqual(aEnvio(editor), [
    { id: 'a', tipo: 'opcion', texto: 'Formato', obligatoria: true, opciones: ['Presencial', 'Virtual'] },
    { id: 'b', tipo: 'sino', texto: 'Recomendarías', obligatoria: false },
  ]);
});

test('mover y cambiarTipo', () => {
  assert.deepEqual(mover([1, 2, 3], 0, 1), [2, 1, 3]);
  assert.deepEqual(mover([1, 2, 3], 0, -1), [1, 2, 3]);
  assert.deepEqual(mover([1, 2, 3], 2, 1), [1, 2, 3]);
  assert.deepEqual(cambiarTipo({ tipo: 'sino', opciones: [] }, 'opcion').opciones, ['', '']);
  assert.deepEqual(cambiarTipo({ tipo: 'opcion', opciones: ['a', 'b', 'c'] }, 'opcion').opciones, ['a', 'b', 'c']);
});

test('porcentaje y decimal', () => {
  assert.equal(porcentaje(1, 3), 33);
  assert.equal(porcentaje(0, 0), 0);
  assert.equal(decimal(4.3), '4,3');
  assert.equal(decimal(null), '–');
});
