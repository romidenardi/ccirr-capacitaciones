// Textos de los mails en las pantallas de administración

export const TIPOS_MAIL = {
  inscripcion: 'Confirmación de inscripción',
  pago_confirmado: 'Pago confirmado',
  pago_rechazado: 'Pago rechazado',
  recordatorio: 'Recordatorio de clase',
  usuario: 'Acceso de usuario',
  prueba: 'Mail de prueba',
  material: 'Aviso de material',
  certificado: 'Certificado',
  empresa: 'Acceso de empresa',
  encuesta: 'Encuesta',
};

export const ESTADOS_MAIL = {
  enviado: { texto: 'Enviado', clase: 'estado--publicada' },
  pendiente: { texto: 'Enviando', clase: 'estado--revisar' },
  error: { texto: 'Error', clase: 'estado--cancelada' },
};

// "2026-11-30T18:05:00.000Z" → "30/11 15:05" (hora de Argentina)
export const fechaHora = (iso) =>
  new Date(iso).toLocaleString('es-AR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
    timeZone: 'America/Argentina/Buenos_Aires',
  });
