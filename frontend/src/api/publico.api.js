import api from './axios.js';

// Rutas públicas: no necesitan sesión
export const getCapacitacionPublica = (slug) => api.get(`/publico/capacitaciones/${slug}`).then((res) => res.data);
export const buscarEmpresaPorCuit = (cuit) => api.get(`/publico/empresas/cuit/${cuit}`).then((res) => res.data);
export const enviarInscripcion = (slug, datos) =>
  api.post(`/publico/capacitaciones/${slug}/inscripciones`, datos).then((res) => res.data);

// "Mi inscripción": datos con el token personal que llega por mail
export const getMiInscripcion = (token) => api.get(`/publico/mi-inscripcion/${token}`).then((res) => res.data);
export const recuperarMiInscripcion = (email) =>
  api.post('/publico/mi-inscripcion/recuperar', { email }).then((res) => res.data);
export const responderEncuesta = (token, respuestas) =>
  api.post(`/publico/mi-inscripcion/${token}/encuesta`, { respuestas }).then((res) => res.data);
// Descarga directa (no necesita sesión: el token es la llave)
export const urlMaterial = (token, materialId) =>
  `${import.meta.env.VITE_API_URL}/publico/mi-inscripcion/${token}/materiales/${materialId}`;
export const urlCertificado = (token) => `${import.meta.env.VITE_API_URL}/publico/mi-inscripcion/${token}/certificado`;
export const validarCertificado = (codigo) =>
  api.get(`/publico/certificados/${encodeURIComponent(codigo)}`).then((res) => res.data);

// Acceso de empresas
export const pedirAccesoEmpresa = (email) => api.post('/publico/empresas/acceso', { email }).then((res) => res.data);
export const getPortalEmpresa = (token) => api.get(`/publico/empresa/${token}`).then((res) => res.data);
export const urlCertificadoEmpresa = (token, inscripcionId) =>
  `${import.meta.env.VITE_API_URL}/publico/empresa/${token}/certificados/${inscripcionId}`;
// ZIP con los certificados que la empresa puede ver (todos, o los de una capacitación)
export const urlZipEmpresa = (token, capacitacionId) =>
  `${import.meta.env.VITE_API_URL}/publico/empresa/${token}/certificados/zip${capacitacionId ? `?capacitacion=${capacitacionId}` : ''}`;
