// Formatos para los mails (en castellano de Argentina)

export const escapar = (texto) =>
  String(texto ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

// "2027-03-02" → "martes 2 de marzo"
export const fechaLarga = (iso) => {
  const [anio, mes, dia] = iso.split('-').map(Number);
  return new Date(Date.UTC(anio, mes - 1, dia)).toLocaleDateString('es-AR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  });
};

export const hora = (valor) => (valor ? String(valor).slice(0, 5) : '');

export const pesos = (monto) =>
  Number(monto).toLocaleString('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 });

const MODALIDADES = { presencial: 'Presencial', virtual: 'Virtual', hibrida: 'Híbrida' };
export const modalidad = (m) => MODALIDADES[m] || m;
export const usaLink = (m) => m === 'virtual' || m === 'hibrida';

// Las fechas y horas de las clases están en hora de Argentina (UTC-3, sin horario de verano)
export const inicioDeClase = (clase) => new Date(`${clase.fecha}T${String(clase.horaInicio).slice(0, 5)}:00-03:00`);
