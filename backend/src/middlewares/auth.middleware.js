import { CapacitacionDocente, Material, Usuario } from '../models/index.js';
import { leerToken, verificarToken } from '../utils/token.js';

// Deja pasar solo a usuarios con sesión válida y con un rol permitido. Queda en req.usuario.
// Quien tiene una contraseña temporal solo puede usar las rutas que permiten cambiarla.
// Por defecto, solo administración: las rutas que puede usar un docente lo dicen explícitamente.
const autenticar =
  ({ permitirPasswordTemporal = false, roles = ['administrador'] } = {}) =>
  async (req, res, next) => {
    const token = leerToken(req.headers.authorization);
    if (!token) return res.status(401).json({ message: 'Ingresá con tu usuario para continuar.' });

    const datos = verificarToken(token);
    if (!datos) return res.status(401).json({ message: 'Tu sesión venció. Ingresá de nuevo.' });

    try {
      // Se consulta la base en cada pedido: si se desactiva a alguien, se le cambia el rol o se le restablece
      // la contraseña, el cambio vale en el acto
      const usuario = await Usuario.findByPk(datos.id, {
        attributes: ['id', 'nombre', 'email', 'rol', 'activo', 'debeCambiarPassword', 'sesionVersion'],
      });
      if (!usuario || !usuario.activo || (datos.v ?? 0) !== usuario.sesionVersion) {
        return res.status(401).json({ message: 'Tu sesión ya no es válida. Ingresá de nuevo.' });
      }
      if (usuario.debeCambiarPassword && !permitirPasswordTemporal) {
        return res
          .status(403)
          .json({ message: 'Antes de seguir, cambiá tu contraseña temporal.', codigo: 'CAMBIAR_PASSWORD' });
      }
      if (!roles.includes(usuario.rol)) {
        return res.status(403).json({ message: 'Tu usuario no tiene permiso para esta sección.' });
      }
      req.usuario = usuario;
      next();
    } catch (error) {
      next(error);
    }
  };

// Solo administración
export const requireAuth = autenticar();
// Administración o docentes (después, cada ruta controla que el docente tenga asignada la capacitación)
export const requireAuthDocente = autenticar({ roles: ['administrador', 'docente'] });
// Cualquier usuario, aunque tenga la contraseña temporal (ver mis datos y cambiar la contraseña)
export const requireAuthConPasswordTemporal = autenticar({
  permitirPasswordTemporal: true,
  roles: ['administrador', 'docente'],
});

export const esDocente = (usuario) => usuario?.rol === 'docente';

// Ids de las capacitaciones asignadas a un docente
export const capacitacionesDe = async (usuario) =>
  (await CapacitacionDocente.findAll({ where: { usuarioId: usuario.id }, attributes: ['capacitacionId'] })).map(
    (a) => a.capacitacionId,
  );

const sinAcceso = (res) => res.status(403).json({ message: 'No tenés asignada esta capacitación.' });

// Un docente solo puede trabajar sobre las capacitaciones que tiene asignadas.
// obtenerId(req) devuelve el id de la capacitación del pedido (o null si no existe: sigue y el controlador da 404).
const controlarAcceso = (obtenerId) => async (req, res, next) => {
  try {
    if (!esDocente(req.usuario)) return next();
    const capacitacionId = await obtenerId(req);
    if (!capacitacionId) return next();
    const asignada = await CapacitacionDocente.findOne({
      where: { capacitacionId, usuarioId: req.usuario.id },
      attributes: ['capacitacionId'],
    });
    return asignada ? next() : sinAcceso(res);
  } catch (error) {
    next(error);
  }
};

export const accesoCapacitacion = controlarAcceso((req) => req.params.capacitacionId);
export const accesoMaterial = controlarAcceso(
  async (req) => (await Material.findByPk(req.params.id, { attributes: ['capacitacionId'] }))?.capacitacionId,
);
