import { test } from 'node:test';
import assert from 'node:assert/strict';
import { leerCampos } from '../../src/controllers/publico.controller.js';

const todo = {
  telefono: 'opcional',
  dni: 'opcional',
  fechaNacimiento: 'opcional',
  organizacion: 'opcional',
  cargo: 'opcional',
  comoSeEntero: 'opcional',
  restriccionAlimentaria: 'opcional',
};

test('un campo obligatorio vacío se rechaza con un mensaje claro', () => {
  assert.throws(() => leerCampos({}, { ...todo, dni: 'obligatorio' }), /Escribí tu DNI/);
  assert.throws(() => leerCampos({ cuit: '20123456786' }, { ...todo, organizacion: 'obligatorio' }), /organización/);
});

test('los campos que no se piden quedan vacíos aunque lleguen con valor', () => {
  const v = leerCampos(
    { dni: '30111222', cuit: '20123456786', organizacion: 'X' },
    { ...todo, dni: 'no_pedir', organizacion: 'no_pedir' },
  );
  assert.equal(v.dni, null);
  assert.equal(v.cuit, null);
  assert.equal(v.organizacion, null);
});

test('organización opcional: se puede dejar vacía, pero no a medias', () => {
  assert.equal(leerCampos({}, todo).cuit, null);
  assert.throws(() => leerCampos({ cuit: '20123456786' }, todo), /organización/);
});

test('restricción "otra" pide el detalle; las demás lo descartan', () => {
  assert.throws(() => leerCampos({ restriccionAlimentaria: 'otra' }, todo), /cuál es tu restricción/);
  assert.equal(
    leerCampos({ restriccionAlimentaria: 'otra', restriccionOtra: 'sin lactosa' }, todo).restriccionOtra,
    'sin lactosa',
  );
  assert.equal(leerCampos({ restriccionAlimentaria: 'vegano', restriccionOtra: 'x' }, todo).restriccionOtra, null);
});
