import api from './axios.js';

export const getMateriales = (capacitacionId) =>
  api.get(`/capacitaciones/${capacitacionId}/materiales`).then((res) => res.data);

export const subirArchivo = (capacitacionId, archivo, titulo, alProgresar) => {
  const datos = new FormData();
  datos.append('titulo', titulo);
  datos.append('archivo', archivo);
  return api
    .post(`/capacitaciones/${capacitacionId}/materiales`, datos, {
      onUploadProgress: (e) => alProgresar?.(e.total ? Math.round((e.loaded * 100) / e.total) : 0),
    })
    .then((res) => res.data);
};

export const agregarLink = (capacitacionId, titulo, url) =>
  api.post(`/capacitaciones/${capacitacionId}/materiales`, { titulo, url }).then((res) => res.data);
export const renombrarMaterial = (id, titulo) => api.put(`/materiales/${id}`, { titulo }).then((res) => res.data);
export const borrarMaterial = (id) => api.delete(`/materiales/${id}`);
export const getArchivoMaterial = (id) =>
  api.get(`/materiales/${id}/archivo`, { responseType: 'blob' }).then((res) => res.data);
export const avisarMaterial = (capacitacionId) =>
  api.post(`/capacitaciones/${capacitacionId}/materiales/avisar`).then((res) => res.data);
