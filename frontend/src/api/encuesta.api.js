import api from './axios.js';

// Encuesta de satisfacción (administración)
export const getEncuesta = (capacitacionId) =>
  api.get(`/capacitaciones/${capacitacionId}/encuesta`).then((res) => res.data);
export const guardarPreguntas = (capacitacionId, preguntas) =>
  api.put(`/capacitaciones/${capacitacionId}/encuesta`, { preguntas }).then((res) => res.data);
export const avisarEncuesta = (capacitacionId) =>
  api.post(`/capacitaciones/${capacitacionId}/encuesta/avisar`).then((res) => res.data);
export const getExcelEncuesta = (capacitacionId) =>
  api.get(`/capacitaciones/${capacitacionId}/encuesta/excel`, { responseType: 'blob' }).then((res) => res.data);
