import api from './axios.js';

export const getMails = (estado = '') => api.get('/mails', { params: { estado } }).then((res) => res.data);
export const enviarPrueba = () => api.post('/mails/prueba').then((res) => res.data);
export const reintentarMail = (id) => api.post(`/mails/${id}/reintentar`).then((res) => res.data);
