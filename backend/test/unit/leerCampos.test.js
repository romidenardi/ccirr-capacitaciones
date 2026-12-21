import { test } from 'node:test';
import assert from 'node:assert/strict';
import { leerCampos, leerPersona } from '../../src/controllers/publico.controller.js';
import { resolverCampos } from '../../src/utils/camposFormulario.js';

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

// ---------- Inscripciones grupales ----------
import { leerPersonas, leerOrganizacion } from '../../src/controllers/publico.controller.js';

const persona = (n, extra = {}) => ({ nombre: `N${n}`, apellido: `A${n}`, email: `p${n}@x.com`, ...extra });

test('leerPersonas acepta una lista en JSON o los datos sueltos de una persona', () => {
  assert.equal(leerPersonas({ personas: JSON.stringify([persona(1), persona(2)]) }, todo).length, 2);
  assert.equal(leerPersonas(persona(1), todo)[0].email, 'p1@x.com');
});

test('leerPersonas identifica a la persona con el problema', () => {
  const lista = [persona(1, { dni: '30111222' }), persona(2)];
  assert.throws(
    () => leerPersonas({ personas: JSON.stringify(lista) }, { ...todo, dni: 'obligatorio' }),
    /Persona 2: falta el DNI/,
  );
  assert.throws(
    () => leerPersonas({ personas: JSON.stringify([persona(1), persona(2, { email: 'malo' })]) }, todo),
    /Persona 2: el mail no es válido/,
  );
});

test('leerPersonas rechaza mails repetidos y más de 10 personas', () => {
  const repetidas = [persona(1), { ...persona(2), email: 'P1@x.com' }];
  assert.throws(() => leerPersonas({ personas: JSON.stringify(repetidas) }, todo), /mismo mail/);
  const once = Array.from({ length: 11 }, (_, i) => persona(i + 1));
  assert.throws(() => leerPersonas({ personas: JSON.stringify(once) }, todo), /hasta 10/);
});

test('leerOrganizacion controla la organización y "cómo te enteraste" una sola vez', () => {
  assert.throws(() => leerOrganizacion({}, { ...todo, organizacion: 'obligatorio' }), /organización/);
  assert.equal(
    leerOrganizacion({ cuit: '20123456786', organizacion: 'X' }, { ...todo, organizacion: 'no_pedir' }).cuit,
    null,
  );
  assert.equal(leerOrganizacion({ comoSeEntero: 'mail' }, todo).comoSeEntero, 'mail');
});

// CUIL válido a partir de un prefijo y un DNI (calcula el dígito verificador)
const cuilDe = (prefijo, dni) => {
  const base = `${prefijo}${String(dni).padStart(8, '0')}`;
  const pesos = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
  const resto = 11 - (pesos.reduce((t, p, i) => t + p * Number(base[i]), 0) % 11);
  return `${base}${resto === 11 ? 0 : resto === 10 ? 9 : resto}`;
};

test('CUIL: no se pide por defecto', () => {
  assert.equal(resolverCampos({}).cuil, 'no_pedir');
  const p = leerPersona(
    { nombre: 'Ana', apellido: 'Gómez', email: 'a@x.com', cuil: '20-30111222-3' },
    resolverCampos({ camposFormulario: { telefono: 'no_pedir', cargo: 'no_pedir' } }),
  );
  assert.equal(p.cuil, null);
});

test('CUIL: obligatorio, formato, dígito verificador y coincidencia con el DNI', () => {
  const campos = resolverCampos({
    camposFormulario: { cuil: 'obligatorio', dni: 'opcional', telefono: 'no_pedir', cargo: 'no_pedir' },
  });
  const base = { nombre: 'Ana', apellido: 'Gómez', email: 'a@x.com' };
  assert.throws(() => leerPersona(base, campos), /Escribí tu CUIL/);
  assert.throws(() => leerPersona(base, campos, 2), /Persona 2: falta el CUIL/);
  const valido = cuilDe('27', 30111222);
  const conGuiones = `${valido.slice(0, 2)}-${valido.slice(2, 10)}-${valido.slice(10)}`;
  assert.equal(leerPersona({ ...base, cuil: conGuiones }, campos).cuil, valido);
  assert.equal(leerPersona({ ...base, cuil: valido, dni: '30111222' }, campos).cuil, valido);
  assert.equal(leerPersona({ ...base, cuil: cuilDe('20', 8111222), dni: '8111222' }, campos).dni, '8111222');
  const malDigito = `${valido.slice(0, 10)}${(Number(valido[10]) + 1) % 10}`;
  assert.throws(() => leerPersona({ ...base, cuil: malDigito }, campos), /El CUIL no es válido/);
  assert.throws(() => leerPersona({ ...base, cuil: cuilDe('30', 30111222) }, campos), /El CUIL no es válido/);
  assert.throws(() => leerPersona({ ...base, cuil: valido, dni: '30111223' }, campos), /no coincide con el DNI/);
  assert.throws(
    () => leerPersona({ ...base, cuil: valido, dni: '30111223' }, campos, 3),
    /Persona 3: El CUIL no coincide/,
  );
});
