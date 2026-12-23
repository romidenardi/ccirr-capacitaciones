import { test } from 'node:test';
import assert from 'node:assert/strict';
import ExcelJS from 'exceljs';
import { analizarFilas, leerPlanilla, normalizar } from '../../src/services/importarSocios.service.js';

// CUIT válido a partir de 10 dígitos (calcula el verificador)
const cuit = (base) => {
  const pesos = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
  const resto = 11 - (pesos.reduce((t, p, i) => t + p * Number(base[i]), 0) % 11);
  return `${base}${resto === 11 ? 0 : resto === 10 ? 9 : resto}`;
};
const C1 = cuit('3071111111');
const C2 = cuit('3072222222');
const C3 = cuit('3073333333');
const C4 = cuit('3074444444');

const fila = (n, datos) => ({ fila: n, cuit: '', nombre: '', rubro: '', email: '', ...datos });

test('normalizar: sin mayúsculas, tildes ni espacios de más', () => {
  assert.equal(normalizar('  Razón   Social '), 'razon social');
});

test('analizarFilas: crea, actualiza, completa CUIT y deja igual lo que no cambia', () => {
  const existentes = [
    {
      id: 'a',
      nombre: 'Metalúrgica Sur',
      cuit: C1,
      rubro: 'Metal',
      emailContacto: 'viejo@x.com',
      esSocia: false,
      pendienteRevision: true,
    },
    {
      id: 'b',
      nombre: 'Lácteos del Centro',
      cuit: null,
      rubro: null,
      emailContacto: null,
      esSocia: false,
      pendienteRevision: false,
    },
    {
      id: 'c',
      nombre: 'Textil Rafaela',
      cuit: C3,
      rubro: 'Textil',
      emailContacto: 'rrhh@textil.com',
      esSocia: true,
      pendienteRevision: false,
    },
  ];
  const r = analizarFilas(
    [
      fila(2, { cuit: C1, nombre: 'Metalúrgica Sur S.A.', email: 'RRHH@Metal.com' }),
      fila(3, { cuit: `${C2.slice(0, 2)}-${C2.slice(2, 10)}-${C2[10]}`, nombre: 'LÁCTEOS DEL CENTRO' }),
      fila(4, { cuit: C3, nombre: 'Textil Rafaela' }),
      fila(5, { cuit: C4, nombre: 'Nueva SRL', rubro: 'Servicios', email: 'hola@nueva.com' }),
    ],
    existentes,
  );
  assert.deepEqual(r.crear, [
    { fila: 5, datos: { cuit: C4, nombre: 'Nueva SRL', rubro: 'Servicios', emailContacto: 'hola@nueva.com' } },
  ]);
  assert.deepEqual(
    r.actualizar.map((a) => [a.fila, a.id, a.cambios]),
    [
      [
        2,
        'a',
        { nombre: 'Metalúrgica Sur S.A.', emailContacto: 'rrhh@metal.com', esSocia: true, pendienteRevision: false },
      ],
      [3, 'b', { cuit: C2, nombre: 'LÁCTEOS DEL CENTRO', esSocia: true }],
    ],
  );
  // El rubro vacío en el Excel no borra el que ya tenía
  assert.equal(r.actualizar[0].cambios.rubro, undefined);
  assert.deepEqual(r.sinCambios, [{ fila: 4, nombre: 'Textil Rafaela' }]);
  assert.deepEqual(r.errores, []);
});

test('analizarFilas: errores por fila y advertencia de mail', () => {
  const existentes = [
    { id: 'x', nombre: 'Ocupada', cuit: C4, rubro: null, emailContacto: null, esSocia: true, pendienteRevision: false },
  ];
  const r = analizarFilas(
    [
      fila(2, { nombre: 'Sin CUIT' }),
      fila(3, { cuit: '30-11111111-1', nombre: 'CUIT malo' }),
      fila(4, { cuit: C1 }),
      fila(5, { cuit: C2, nombre: 'Una', email: 'no-es-mail' }),
      fila(6, { cuit: C2, nombre: 'Otra' }),
      fila(7, { cuit: C3, nombre: 'una' }),
      fila(8, { cuit: C1, nombre: 'OCUPADA' }),
    ],
    existentes,
  );
  assert.deepEqual(
    r.errores.map((e) => [e.fila, e.mensaje]),
    [
      [2, 'Falta el CUIT.'],
      [3, 'El CUIT no es válido.'],
      [4, 'Falta el nombre de la empresa.'],
      [6, 'El CUIT está repetido en el Excel (fila 5).'],
      [7, 'El nombre está repetido en el Excel con otro CUIT (fila 5).'],
      [8, 'Ya hay otra empresa con el nombre «Ocupada» y otro CUIT. Revisá cuál es la correcta.'],
    ],
  );
  assert.equal(r.crear.length, 1);
  assert.equal(r.crear[0].datos.emailContacto, null);
  assert.match(r.advertencias[0].mensaje, /no es válido: se importa sin mail/);
});

const excel = async (filas) => {
  const libro = new ExcelJS.Workbook();
  const hoja = libro.addWorksheet('Hoja 1');
  filas.forEach((f) => hoja.addRow(f));
  return Buffer.from(await libro.xlsx.writeBuffer());
};

test('leerPlanilla: encuentra los títulos aunque cambien de nombre y lee CUIT numéricos', async () => {
  const buffer = await excel([
    ['Padrón de socios 2026'],
    [],
    ['Razón social', 'C.U.I.T.', 'Correo electrónico', 'Actividad'],
    ['Metalúrgica Sur', Number(C1), { text: 'rrhh@metal.com', hyperlink: 'mailto:rrhh@metal.com' }, 'Metal'],
    [],
    ['  Textil   Rafaela ', `${C3.slice(0, 2)}-${C3.slice(2, 10)}-${C3[10]}`, '', ''],
  ]);
  const filas = await leerPlanilla(buffer);
  assert.deepEqual(filas, [
    { fila: 4, cuit: C1, nombre: 'Metalúrgica Sur', rubro: 'Metal', email: 'rrhh@metal.com' },
    { fila: 6, cuit: `${C3.slice(0, 2)}-${C3.slice(2, 10)}-${C3[10]}`, nombre: 'Textil Rafaela', rubro: '', email: '' },
  ]);
});

test('leerPlanilla: avisa si faltan columnas o el archivo no es un Excel', async () => {
  await assert.rejects(
    leerPlanilla(
      await excel([
        ['Empresa', 'Rubro'],
        ['X', 'Y'],
      ]),
    ),
    /CUIT.*Empresa/,
  );
  await assert.rejects(leerPlanilla(Buffer.from('hola')), /Tiene que ser un Excel/);
  await assert.rejects(leerPlanilla(await excel([['CUIT', 'Empresa']])), /no tiene socios/);
});
