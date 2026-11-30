import { enviarRecordatorios } from './notificaciones.service.js';
import { reintentarFallidos } from './mail.service.js';

// Tareas automáticas: cada 10 minutos manda los recordatorios que correspondan y reintenta los mails fallidos
const CADA = 10 * 60 * 1000;

const ejecutar = async () => {
  try {
    const recordatorios = await enviarRecordatorios();
    const reintentos = await reintentarFallidos();
    if (recordatorios || reintentos) {
      console.log(`[tareas] Recordatorios: ${recordatorios}. Reintentos de mails: ${reintentos}.`);
    }
  } catch (error) {
    console.error('[tareas] Error:', error.message);
  }
};

export const iniciarTareas = () => {
  setTimeout(ejecutar, 60 * 1000).unref();
  setInterval(ejecutar, CADA).unref();
};
