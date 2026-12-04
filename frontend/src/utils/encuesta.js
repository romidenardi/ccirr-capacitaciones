// Encuesta de satisfacción: tipos de pregunta, preguntas sugeridas y ayudas para el editor y los resultados

export const TIPOS_PREGUNTA = [
  { valor: 'puntaje', texto: 'Puntaje de 1 a 5' },
  { valor: 'sino', texto: 'Sí o No' },
  { valor: 'opcion', texto: 'Opción única' },
  { valor: 'texto', texto: 'Texto libre' },
];

export const MAXIMO_PREGUNTAS = 20;
export const MAXIMO_OPCIONES = 10;

// Las etiquetas de los extremos del puntaje, para que se entienda qué es 1 y qué es 5
export const EXTREMOS_PUNTAJE = { 1: 'Muy malo', 5: 'Excelente' };

let contador = 0;
const nuevaClave = () => `n${Date.now().toString(36)}${(contador += 1)}`;

// _clave identifica la pregunta en pantalla; el id lo pone el backend la primera vez que se guarda
export const preguntaVacia = (tipo = 'puntaje') => ({
  _clave: nuevaClave(),
  tipo,
  texto: '',
  obligatoria: tipo !== 'texto',
  opciones: tipo === 'opcion' ? ['', ''] : [],
});

const sugerida = (tipo, texto, extra = {}) => ({ ...preguntaVacia(tipo), texto, ...extra });

export const preguntasSugeridas = () => [
  sugerida('puntaje', 'En general, ¿cómo calificás la capacitación?'),
  sugerida('puntaje', '¿Cómo calificás a quien la dictó?'),
  sugerida('puntaje', '¿Qué tan útiles te resultan los contenidos para tu trabajo?'),
  sugerida('opcion', 'La duración te pareció…', { opciones: ['Corta', 'Adecuada', 'Larga'] }),
  sugerida('sino', '¿Recomendarías esta capacitación?'),
  sugerida('texto', '¿Qué podríamos mejorar o qué temas te gustaría para próximas capacitaciones?'),
];

// Preguntas guardadas → editor
export const aEditor = (preguntas = []) =>
  preguntas.map((p) => ({ ...p, _clave: p.id || nuevaClave(), opciones: p.opciones || [] }));

// Editor → envío: sin claves internas, opciones solo en "opción única" y sin opciones vacías
export const aEnvio = (preguntas) =>
  preguntas.map(({ _clave, opciones, ...p }) => {
    const limpia = { ...p, texto: p.texto.trim() };
    if (p.tipo === 'opcion') limpia.opciones = opciones.map((o) => o.trim()).filter(Boolean);
    return limpia;
  });

// Mueve un elemento una posición (-1 arriba, +1 abajo)
export const mover = (lista, indice, direccion) => {
  const destino = indice + direccion;
  if (destino < 0 || destino >= lista.length) return lista;
  const copia = [...lista];
  [copia[indice], copia[destino]] = [copia[destino], copia[indice]];
  return copia;
};

// Cambia el tipo de una pregunta: al pasar a "opción única" arranca con dos opciones vacías
export const cambiarTipo = (pregunta, tipo) => ({
  ...pregunta,
  tipo,
  opciones: tipo === 'opcion' && pregunta.opciones.length < 2 ? ['', ''] : pregunta.opciones,
});

export const porcentaje = (parte, total) => (total ? Math.round((parte * 100) / total) : 0);

// 4.3 → "4,3"
export const decimal = (n) => (n === null || n === undefined ? '–' : String(n).replace('.', ','));
