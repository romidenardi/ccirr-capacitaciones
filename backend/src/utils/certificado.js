import crypto from 'node:crypto';

// Reglas y textos del certificado

// Código de validación: "CCIRR-26-7K3M9P" (año de emisión + 6 caracteres sin letras ni números que se confundan)
const CARACTERES = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const generarCodigo = (fecha = new Date(), azar = crypto.randomInt) => {
  const anio = String(fecha.getFullYear()).slice(-2);
  const sufijo = Array.from({ length: 6 }, () => CARACTERES[azar(CARACTERES.length)]).join('');
  return `CCIRR-${anio}-${sufijo}`;
};

export const normalizarCodigo = (codigo) =>
  String(codigo || '')
    .trim()
    .toUpperCase();

const minutos = (hora) => {
  const [h, m] = String(hora).split(':').map(Number);
  return h * 60 + m;
};

// Duración total en minutos. null si alguna clase no tiene hora de fin (no se puede calcular con certeza).
export const duracionTotal = (clases) => {
  if (!clases.length || clases.some((c) => !c.horaFin)) return null;
  return clases.reduce((total, c) => total + Math.max(0, minutos(c.horaFin) - minutos(c.horaInicio)), 0);
};

// 240 → "4 horas"; 90 → "1 hora y 30 minutos"; 45 → "45 minutos"
export const textoDuracion = (totalMinutos) => {
  if (!totalMinutos) return '';
  const horas = Math.floor(totalMinutos / 60);
  const resto = totalMinutos % 60;
  const h = horas ? `${horas} ${horas === 1 ? 'hora' : 'horas'}` : '';
  const m = resto ? `${resto} ${resto === 1 ? 'minuto' : 'minutos'}` : '';
  return [h, m].filter(Boolean).join(' y ');
};

const MESES = [
  'enero',
  'febrero',
  'marzo',
  'abril',
  'mayo',
  'junio',
  'julio',
  'agosto',
  'septiembre',
  'octubre',
  'noviembre',
  'diciembre',
];
const partes = (iso) => {
  const [anio, mes, dia] = iso.split('-').map(Number);
  return { anio, mes: MESES[mes - 1], dia };
};

// "2 de marzo de 2027"
export const fechaTexto = (iso) => {
  const { anio, mes, dia } = partes(iso);
  return `${dia} de ${mes} de ${anio}`;
};

// "el 2 de marzo de 2027" o "entre el 2 de marzo y el 30 de marzo de 2027"
export const textoPeriodo = (clases) => {
  const fechas = clases.map((c) => c.fecha).sort();
  const desde = fechas[0];
  const hasta = fechas.at(-1);
  if (desde === hasta) return `el ${fechaTexto(desde)}`;
  const d = partes(desde);
  const h = partes(hasta);
  const inicio = d.anio === h.anio ? `${d.dia} de ${d.mes}` : fechaTexto(desde);
  return `entre el ${inicio} y el ${fechaTexto(hasta)}`;
};

// "a los 25 días del mes de noviembre de 2026" (el día 1: "al primer día del mes de...").
// El modelo UNRaf dice "del 2026": conArticulo agrega ese "del".
export const textoDiasDelMes = (iso, { conArticulo = false } = {}) => {
  const { anio, mes, dia } = partes(iso);
  const dias = dia === 1 ? 'al primer día' : `a los ${dia} días`;
  return `${dias} del mes de ${mes} ${conArticulo ? 'del' : 'de'} ${anio}`;
};

// Modalidad de la capacitación según sus clases: "presencial", "virtual" o "híbrido"
export const textoModalidad = (clases) => {
  const modalidades = new Set(clases.map((c) => c.modalidad || 'presencial'));
  if (modalidades.size === 1 && modalidades.has('presencial')) return 'presencial';
  if (modalidades.size === 1 && modalidades.has('virtual')) return 'virtual';
  return 'híbrido';
};

// Modelos de certificado: el general del CCIRR y los de capacitaciones con otras instituciones
export const MODELOS_CERTIFICADO = ['general', 'unraf', 'came'];
export const modeloValido = (modelo) => (MODELOS_CERTIFICADO.includes(modelo) ? modelo : 'general');

// Qué modelo, firmantes y logos lleva el certificado de una capacitación.
// Sin configuración: modelo general, los firmantes marcados "por defecto" y ningún logo adicional.
export const resolverCertificado = (capacitacion, firmantes, logos) => {
  const config = capacitacion.certificadoConfig;
  if (!config) return { modelo: 'general', firmantes: firmantes.filter((f) => f.porDefecto), logos: [] };
  const porId = (lista) => new Map(lista.map((x) => [x.id, x]));
  const f = porId(firmantes);
  const l = porId(logos);
  return {
    modelo: modeloValido(config.modelo),
    firmantes: (config.firmantes || []).map((id) => f.get(id)).filter(Boolean),
    logos: (config.logos || []).map((id) => l.get(id)).filter(Boolean),
  };
};
