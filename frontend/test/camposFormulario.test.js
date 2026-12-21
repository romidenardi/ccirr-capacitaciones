import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CAMPOS, resolverCampos, requiereOrganizacion, etiqueta } from '../src/utils/camposFormulario.js';

test('resolverCampos aplica valores por defecto y la regla de la organización', () => {
  assert.equal(resolverCampos({}).telefono, 'obligatorio');
  assert.equal(resolverCampos({ camposFormulario: { organizacion: 'no_pedir' } }).organizacion, 'no_pedir');
  assert.equal(
    resolverCampos({ camposFormulario: { organizacion: 'no_pedir' }, costoNoSocios: '10000' }).organizacion,
    'obligatorio',
  );
});

test('requiereOrganizacion y etiqueta', () => {
  assert.equal(requiereOrganizacion({ costoSocios: '5000', costoNoSocios: '5000' }), false);
  assert.equal(requiereOrganizacion({ exclusivoSocios: true }), true);
  assert.equal(etiqueta('DNI', 'opcional'), 'DNI (opcional)');
  assert.equal(etiqueta('DNI', 'obligatorio'), 'DNI');
});

test('CUIL: aparece debajo del DNI y no se pide por defecto', () => {
  const orden = CAMPOS.map((c) => c.campo);
  assert.equal(orden.indexOf('cuil'), orden.indexOf('dni') + 1);
  assert.equal(resolverCampos({}).cuil, 'no_pedir');
  assert.equal(resolverCampos({ camposFormulario: { cuil: 'obligatorio' } }).cuil, 'obligatorio');
});
