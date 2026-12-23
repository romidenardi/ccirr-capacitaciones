import api from './axios.js';

export const getEmpresas = (filtros = {}) => api.get('/empresas', { params: filtros }).then((res) => res.data);
export const getRubros = () => api.get('/empresas/rubros').then((res) => res.data);
export const getEmpresa = (id) => api.get(`/empresas/${id}`).then((res) => res.data);
export const createEmpresa = (data) => api.post('/empresas', data).then((res) => res.data);
export const updateEmpresa = (id, data) => api.put(`/empresas/${id}`, data).then((res) => res.data);
export const deleteEmpresa = (id) => api.delete(`/empresas/${id}`);
export const enviarAccesoEmpresa = (id, renovar = false) =>
  api.post(`/empresas/${id}/acceso`, { renovar }).then((res) => res.data);
export const getZipEmpresa = (id) =>
  api.get(`/empresas/${id}/certificados/zip`, { responseType: 'blob' }).then((res) => res.data);
// Padrón de socios desde Excel: sin confirmar devuelve la vista previa; con confirmar, importa
export const importarSocios = (planilla, confirmar) => {
  const datos = new FormData();
  datos.append('planilla', planilla);
  datos.append('confirmar', String(confirmar));
  return api.post('/empresas/importar', datos).then((res) => res.data);
};
export const getModeloSocios = () =>
  api.get('/empresas/importar/modelo', { responseType: 'blob' }).then((res) => res.data);
