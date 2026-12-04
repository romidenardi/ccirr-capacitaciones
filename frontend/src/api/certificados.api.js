import api from './axios.js';

const conImagen = (datos) => {
  const form = new FormData();
  for (const [clave, valor] of Object.entries(datos))
    if (valor !== undefined && valor !== null) form.append(clave, valor);
  return form;
};

export const getFirmantes = () => api.get('/firmantes').then((res) => res.data);
export const createFirmante = (datos) => api.post('/firmantes', conImagen(datos)).then((res) => res.data);
export const updateFirmante = (id, datos) => api.put(`/firmantes/${id}`, conImagen(datos)).then((res) => res.data);
export const deleteFirmante = (id) => api.delete(`/firmantes/${id}`);
export const getImagenFirmante = (id) =>
  api.get(`/firmantes/${id}/imagen`, { responseType: 'blob' }).then((res) => res.data);

export const getLogos = () => api.get('/logos').then((res) => res.data);
export const createLogo = (datos) => api.post('/logos', conImagen(datos)).then((res) => res.data);
export const deleteLogo = (id) => api.delete(`/logos/${id}`);
export const getImagenLogo = (id) => api.get(`/logos/${id}/imagen`, { responseType: 'blob' }).then((res) => res.data);

export const getVistaPrevia = (capacitacionId) =>
  api
    .get(`/capacitaciones/${capacitacionId}/certificados/vista-previa`, { responseType: 'blob' })
    .then((res) => res.data);
export const emitirCertificados = (capacitacionId) =>
  api.post(`/capacitaciones/${capacitacionId}/certificados/emitir`).then((res) => res.data);

export const getCertificado = (inscripcionId) =>
  api.get(`/inscripciones/${inscripcionId}/certificado`, { responseType: 'blob' }).then((res) => res.data);
export const emitirCertificado = (inscripcionId) =>
  api.post(`/inscripciones/${inscripcionId}/certificado`).then((res) => res.data);
export const anularCertificado = (inscripcionId) => api.delete(`/inscripciones/${inscripcionId}/certificado`);
export const getZipCapacitacion = (capacitacionId) =>
  api.get(`/capacitaciones/${capacitacionId}/certificados/zip`, { responseType: 'blob' }).then((res) => res.data);
