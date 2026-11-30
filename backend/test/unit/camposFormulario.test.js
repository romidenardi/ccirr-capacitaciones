import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  resolverCampos,
  requiereOrganizacion,
  resumenRestricciones,
  textoRestriccion,
} from '../../src/utils/camposFormulario.js';

test('sin configuración usa los valores por defecto', () => {
  const c = resolverCampos({ camposFormulario: null, costoSocios: null, costoNoSocios: null });
  assert.equal(c.telefono, 'obligatorio');
  assert.equal(c.dni, 'opcional');
  assert.equal(c.restriccionAlimentaria, 'opcional');
});

test('respeta lo configurado y descarta valores inválidos', () => {
  const c = resolverCampos({ camposFormulario: { dni: 'obligatorio', cargo: 'no_pedir', telefono: 'cualquiera' } });
  assert.equal(c.dni, 'obligatorio');
  assert.equal(c.cargo, 'no_pedir');
  assert.equal(c.telefono, 'obligatorio');
});

test('la organización es obligatoria si el precio depende de ser socio', () => {
  assert.equal(requiereOrganizacion({ costoSocios: null, costoNoSocios: '15000.00' }), true);
  assert.equal(requiereOrganizacion({ costoSocios: '5000', costoNoSocios: '5000.00' }), false);
  assert.equal(requiereOrganizacion({ exclusivoSocios: true }), true);
  const c = resolverCampos({ camposFormulario: { organizacion: 'no_pedir' }, costoNoSocios: 15000 });
  assert.equal(c.organizacion, 'obligatorio');
});

test('resumen y texto de restricciones alimentarias', () => {
  const lista = [
    { restriccionAlimentaria: 'celiaco' },
    { restriccionAlimentaria: 'celiaco' },
    { restriccionAlimentaria: 'vegano' },
    { restriccionAlimentaria: 'otra', restriccionOtra: 'sin lactosa' },
    { restriccionAlimentaria: 'no' },
    { restriccionAlimentaria: null },
  ];
  assert.deepEqual(resumenRestricciones(lista), { celiaco: 2, vegano: 1, vegetariano: 0, otras: ['sin lactosa'] });
  assert.equal(
    textoRestriccion({ restriccionAlimentaria: 'otra', restriccionOtra: 'sin lactosa' }),
    'Otra: sin lactosa',
  );
  assert.equal(textoRestriccion({ restriccionAlimentaria: null }), '');
});
