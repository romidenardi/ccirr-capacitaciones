import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizarPreguntas,
  validarRespuestas,
  resumirResultados,
  encuestaRequerida,
  encuestaActiva,
} from '../../src/utils/encuesta.js';
import { mailEncuesta } from '../../src/mails/plantillas.js';

const preguntas = [
  { id: 'general', tipo: 'puntaje', texto: '¿Cómo calificás la capacitación?', obligatoria: true },
  { id: 'recomienda', tipo: 'sino', texto: '¿La recomendarías?', obligatoria: true },
  {
    id: 'formato',
    tipo: 'opcion',
    texto: '¿Qué formato preferís?',
    obligatoria: true,
    opciones: ['Presencial', 'Virtual'],
  },
  { id: 'mejoras', tipo: 'texto', texto: '¿Qué mejorarías?', obligatoria: false },
];

test('normalizarPreguntas: limpia textos, conserva ids y obligatoria por defecto', () => {
  const r = normalizarPreguntas([
    { id: 'a', tipo: 'puntaje', texto: '  ¿Qué tal?  ' },
    { tipo: 'opcion', texto: 'Formato', opciones: [' Presencial ', '', 'Virtual'], obligatoria: false },
  ]);
  assert.equal(r[0].id, 'a');
  assert.equal(r[0].texto, '¿Qué tal?');
  assert.equal(r[0].obligatoria, true);
  assert.ok(r[1].id.length > 10);
  assert.deepEqual(r[1].opciones, ['Presencial', 'Virtual']);
  assert.equal(r[1].obligatoria, false);
  assert.equal(r[0].opciones, undefined);
});

test('normalizarPreguntas: errores con el número de pregunta', () => {
  assert.throws(() => normalizarPreguntas([{ tipo: 'puntaje', texto: '' }]), /Pregunta 1: escribí la pregunta/);
  assert.throws(() => normalizarPreguntas([{ tipo: 'nada', texto: 'x' }]), /Pregunta 1: elegí el tipo/);
  assert.throws(
    () =>
      normalizarPreguntas([
        { tipo: 'sino', texto: 'a' },
        { tipo: 'opcion', texto: 'b', opciones: ['Una'] },
      ]),
    /Pregunta 2: escribí al menos dos opciones/,
  );
  assert.throws(
    () => normalizarPreguntas([{ tipo: 'opcion', texto: 'b', opciones: ['Sí', 'sí'] }]),
    /opciones repetidas/,
  );
  assert.throws(() => normalizarPreguntas('x'), /formato/);
  assert.throws(
    () => normalizarPreguntas(Array.from({ length: 21 }, () => ({ tipo: 'sino', texto: 'a' }))),
    /hasta 20/,
  );
});

test('normalizarPreguntas: ids repetidos se reemplazan', () => {
  const r = normalizarPreguntas([
    { id: 'x', tipo: 'sino', texto: 'a' },
    { id: 'x', tipo: 'sino', texto: 'b' },
  ]);
  assert.notEqual(r[0].id, r[1].id);
});

test('validarRespuestas: acepta respuestas válidas y descarta lo que sobra', () => {
  const r = validarRespuestas(preguntas, {
    general: '4',
    recomienda: 'si',
    formato: 'Virtual',
    mejoras: '  Más práctica ',
    otra: 'basura',
  });
  assert.deepEqual(r, { general: 4, recomienda: 'si', formato: 'Virtual', mejoras: 'Más práctica' });
});

test('validarRespuestas: obligatorias y valores fuera de rango', () => {
  assert.throws(() => validarRespuestas(preguntas, { recomienda: 'si', formato: 'Virtual' }), /pregunta 1/);
  assert.throws(() => validarRespuestas(preguntas, { general: 6, recomienda: 'si', formato: 'Virtual' }), /de 1 a 5/);
  assert.throws(() => validarRespuestas(preguntas, { general: 2.5, recomienda: 'si', formato: 'Virtual' }), /de 1 a 5/);
  assert.throws(
    () => validarRespuestas(preguntas, { general: 3, recomienda: 'tal vez', formato: 'Virtual' }),
    /Sí o No/,
  );
  assert.throws(() => validarRespuestas(preguntas, { general: 3, recomienda: 'no', formato: 'Mixto' }), /opciones/);
  assert.throws(
    () => validarRespuestas(preguntas, { general: 3, recomienda: 'no', formato: 'Virtual', mejoras: 'x'.repeat(2001) }),
    /demasiado larga/,
  );
  // La opcional puede faltar
  assert.deepEqual(
    validarRespuestas(preguntas, { general: 5, recomienda: 'no', formato: 'Presencial', mejoras: ' ' }),
    {
      general: 5,
      recomienda: 'no',
      formato: 'Presencial',
    },
  );
});

test('resumirResultados: promedio, distribución, conteos y textos', () => {
  const filas = [
    { general: 5, recomienda: 'si', formato: 'Virtual', mejoras: 'Más tiempo' },
    { general: 4, recomienda: 'si', formato: 'Presencial' },
    { general: 4, recomienda: 'no', formato: 'Virtual' },
  ];
  const [g, s, f, t] = resumirResultados(preguntas, filas);
  assert.equal(g.promedio, 4.3);
  assert.deepEqual(g.distribucion, [0, 0, 0, 2, 1]);
  assert.equal(g.respuestas, 3);
  assert.deepEqual([s.si, s.no], [2, 1]);
  assert.deepEqual(f.opciones, [
    { opcion: 'Presencial', cantidad: 1 },
    { opcion: 'Virtual', cantidad: 2 },
  ]);
  assert.deepEqual(t.textos, ['Más tiempo']);
  assert.equal(t.respuestas, 1);
  assert.equal(resumirResultados(preguntas, [])[0].promedio, null);
});

test('encuestaRequerida y encuestaActiva', () => {
  assert.equal(encuestaRequerida({ encuesta: true, encuestaObligatoria: true, entregaCertificado: true }), true);
  assert.equal(encuestaRequerida({ encuesta: true, encuestaObligatoria: true, entregaCertificado: false }), false);
  assert.equal(encuestaRequerida({ encuesta: false, encuestaObligatoria: true, entregaCertificado: true }), false);
  assert.equal(encuestaActiva({ encuesta: true, encuestaPreguntas: preguntas }), true);
  assert.equal(encuestaActiva({ encuesta: true, encuestaPreguntas: [] }), false);
  assert.equal(encuestaActiva({ encuesta: false, encuestaPreguntas: preguntas }), false);
});

test('mailEncuesta: aviso del certificado solo si es obligatoria', () => {
  const datos = {
    inscripcion: { nombre: 'Ana' },
    capacitacion: { nombre: 'Ventas <B2B>' },
    cantidad: 4,
    urlEncuesta: 'https://x/mi-inscripcion/abc#encuesta',
  };
  const con = mailEncuesta({ ...datos, requerida: true });
  assert.equal(con.asunto, 'Encuesta: Ventas <B2B>');
  assert.match(con.html, /Ventas &lt;B2B&gt;/);
  assert.match(con.html, /necesario para recibir tu certificado/);
  assert.match(con.texto, /4 preguntas/);
  assert.match(con.texto, /#encuesta/);
  const sin = mailEncuesta({ ...datos, cantidad: 1, requerida: false });
  assert.doesNotMatch(sin.texto, /certificado/);
  assert.match(sin.texto, /1 pregunta y/);
});
