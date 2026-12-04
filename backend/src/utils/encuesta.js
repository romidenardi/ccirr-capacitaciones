import crypto from 'node:crypto';

// Reglas de la encuesta de satisfacción: preguntas, respuestas y resultados

export const TIPOS_PREGUNTA = ['puntaje', 'sino', 'opcion', 'texto'];
export const MAXIMO_PREGUNTAS = 20;
export const MAXIMO_OPCIONES = 10;
export const LARGO_TEXTO_PREGUNTA = 300;
export const LARGO_OPCION = 120;
export const LARGO_RESPUESTA = 2000;

const error = (mensaje) => Object.assign(new Error(mensaje), { status: 400 });
const texto = (valor) => (typeof valor === 'string' ? valor.trim() : '');
const idValido = (id) => typeof id === 'string' && /^[\w-]{1,40}$/.test(id);

// Limpia y controla las preguntas que arma quien administra.
// Cada una: { id, tipo, texto, obligatoria, opciones } (opciones solo en "opción única").
export const normalizarPreguntas = (lista) => {
  if (!Array.isArray(lista)) throw error('Las preguntas no tienen el formato esperado.');
  if (lista.length > MAXIMO_PREGUNTAS) throw error(`La encuesta puede tener hasta ${MAXIMO_PREGUNTAS} preguntas.`);
  const ids = new Set();
  return lista.map((p, n) => {
    const numero = n + 1;
    const tipo = TIPOS_PREGUNTA.includes(p?.tipo) ? p.tipo : null;
    if (!tipo) throw error(`Pregunta ${numero}: elegí el tipo de respuesta.`);
    const enunciado = texto(p.texto);
    if (!enunciado) throw error(`Pregunta ${numero}: escribí la pregunta.`);
    if (enunciado.length > LARGO_TEXTO_PREGUNTA) throw error(`Pregunta ${numero}: el texto es demasiado largo.`);
    let id = idValido(p.id) ? p.id : crypto.randomUUID();
    if (ids.has(id)) id = crypto.randomUUID();
    ids.add(id);
    const pregunta = { id, tipo, texto: enunciado, obligatoria: p.obligatoria !== false };
    if (tipo === 'opcion') {
      const opciones = (Array.isArray(p.opciones) ? p.opciones : []).map(texto).filter(Boolean);
      if (opciones.length < 2) throw error(`Pregunta ${numero}: escribí al menos dos opciones.`);
      if (opciones.length > MAXIMO_OPCIONES)
        throw error(`Pregunta ${numero}: puede tener hasta ${MAXIMO_OPCIONES} opciones.`);
      if (opciones.some((o) => o.length > LARGO_OPCION))
        throw error(`Pregunta ${numero}: hay una opción demasiado larga.`);
      const repetidas = opciones.map((o) => o.toLowerCase());
      if (new Set(repetidas).size !== repetidas.length) throw error(`Pregunta ${numero}: hay opciones repetidas.`);
      pregunta.opciones = opciones;
    }
    return pregunta;
  });
};

const vacia = (valor) => valor === undefined || valor === null || String(valor).trim() === '';

// Controla las respuestas de una persona y devuelve solo lo que corresponde a cada pregunta.
// Puntaje: entero de 1 a 5. Sí/No: "si" o "no". Opción: una de las opciones. Texto: hasta 2000 caracteres.
export const validarRespuestas = (preguntas, respuestas) => {
  const recibidas = respuestas && typeof respuestas === 'object' && !Array.isArray(respuestas) ? respuestas : {};
  const limpias = {};
  preguntas.forEach((p, n) => {
    const valor = recibidas[p.id];
    if (vacia(valor)) {
      if (p.obligatoria) throw error(`Falta responder la pregunta ${n + 1}: «${p.texto}».`);
      return;
    }
    if (p.tipo === 'puntaje') {
      const puntaje = Number(valor);
      if (!Number.isInteger(puntaje) || puntaje < 1 || puntaje > 5)
        throw error(`Pregunta ${n + 1}: elegí un puntaje de 1 a 5.`);
      limpias[p.id] = puntaje;
    } else if (p.tipo === 'sino') {
      if (!['si', 'no'].includes(valor)) throw error(`Pregunta ${n + 1}: elegí Sí o No.`);
      limpias[p.id] = valor;
    } else if (p.tipo === 'opcion') {
      if (!p.opciones.includes(valor)) throw error(`Pregunta ${n + 1}: elegí una de las opciones.`);
      limpias[p.id] = valor;
    } else {
      const respuesta = String(valor).trim();
      if (respuesta.length > LARGO_RESPUESTA) throw error(`Pregunta ${n + 1}: la respuesta es demasiado larga.`);
      limpias[p.id] = respuesta;
    }
  });
  return limpias;
};

// Resultados de cada pregunta a partir de todas las respuestas
export const resumirResultados = (preguntas, filas) =>
  preguntas.map((p) => {
    const valores = filas.map((r) => r[p.id]).filter((v) => !vacia(v));
    const base = { id: p.id, tipo: p.tipo, texto: p.texto, respuestas: valores.length };
    if (p.tipo === 'puntaje') {
      const distribucion = [1, 2, 3, 4, 5].map((v) => valores.filter((x) => x === v).length);
      const suma = valores.reduce((total, v) => total + v, 0);
      return { ...base, promedio: valores.length ? Math.round((suma / valores.length) * 10) / 10 : null, distribucion };
    }
    if (p.tipo === 'sino') {
      return { ...base, si: valores.filter((v) => v === 'si').length, no: valores.filter((v) => v === 'no').length };
    }
    if (p.tipo === 'opcion') {
      return {
        ...base,
        opciones: p.opciones.map((o) => ({ opcion: o, cantidad: valores.filter((v) => v === o).length })),
      };
    }
    return { ...base, textos: valores };
  });

// Si el certificado depende de haber respondido la encuesta
export const encuestaRequerida = (capacitacion) =>
  Boolean(capacitacion.encuesta && capacitacion.encuestaObligatoria && capacitacion.entregaCertificado);

// La encuesta está activa si se pide y tiene al menos una pregunta
export const encuestaActiva = (capacitacion) =>
  Boolean(
    capacitacion.encuesta && Array.isArray(capacitacion.encuestaPreguntas) && capacitacion.encuestaPreguntas.length,
  );
