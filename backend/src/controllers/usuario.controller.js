import bcrypt from 'bcryptjs';
import { CapacitacionDocente, Usuario } from '../models/index.js';
import { ROLES } from '../models/usuario.model.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { httpError } from '../utils/httpError.js';
import { generarPasswordTemporal } from '../utils/passwordTemporal.js';
import { notificarUsuario } from '../services/notificaciones.service.js';

const avisar = (datos) => notificarUsuario(datos).catch((error) => console.error('[mail] Usuario:', error.message));

// Usuarios de la plataforma: administración o docentes. La contraseña temporal se devuelve UNA sola vez (al crear o restablecer):
// en la base queda solo cifrada, así que no se puede volver a consultar.

const ATRIBUTOS = ['id', 'nombre', 'email', 'rol', 'activo', 'debeCambiarPassword', 'ultimoIngreso', 'createdAt'];
const publico = (u) => Object.fromEntries(ATRIBUTOS.map((a) => [a, u[a]]));

const buscar = async (id) => {
  const usuario = await Usuario.findByPk(id);
  if (!usuario) throw httpError('Usuario no encontrado.', 404);
  return usuario;
};

export const listUsuarios = asyncHandler(async (req, res) => {
  const usuarios = await Usuario.findAll({ attributes: ATRIBUTOS, order: [['nombre', 'ASC']] });
  res.json(usuarios);
});

export const createUsuario = asyncHandler(async (req, res) => {
  const email = req.body.email.trim().toLowerCase();
  if (await Usuario.findOne({ where: { email } })) throw httpError('Ya hay un usuario con ese mail.', 409);

  const passwordTemporal = generarPasswordTemporal();
  const usuario = await Usuario.create({
    nombre: req.body.nombre.trim(),
    email,
    rol: ROLES.includes(req.body.rol) ? req.body.rol : 'administrador',
    passwordHash: await bcrypt.hash(passwordTemporal, 12),
    debeCambiarPassword: true,
  });
  if (req.body.enviarMail) avisar({ usuario, passwordTemporal, motivo: 'alta' });
  res.status(201).json({ usuario: publico(usuario), passwordTemporal, mailEnviado: Boolean(req.body.enviarMail) });
});

// Cambia el nombre, el rol o activa/desactiva. Nadie puede desactivarse ni cambiarse el rol a sí mismo.
// Al dejar de ser docente, se quita de las capacitaciones que tenía asignadas.
export const updateUsuario = asyncHandler(async (req, res) => {
  const usuario = await buscar(req.params.id);
  const cambios = {};
  if (req.body.nombre !== undefined) cambios.nombre = req.body.nombre.trim();
  if (req.body.rol !== undefined && req.body.rol !== usuario.rol) {
    if (usuario.id === req.usuario.id) throw httpError('No podés cambiar tu propio rol.');
    cambios.rol = req.body.rol;
  }
  if (req.body.activo !== undefined && req.body.activo !== usuario.activo) {
    if (usuario.id === req.usuario.id) throw httpError('No podés desactivar tu propio usuario.');
    cambios.activo = req.body.activo;
    // Al desactivar, se cierran sus sesiones abiertas
    if (!req.body.activo) cambios.sesionVersion = usuario.sesionVersion + 1;
  }
  await usuario.update(cambios);
  if (cambios.rol === 'administrador') await CapacitacionDocente.destroy({ where: { usuarioId: usuario.id } });
  res.json(publico(usuario));
});

// Nueva contraseña temporal (para quien la olvidó). Cierra sus sesiones abiertas.
export const restablecerPassword = asyncHandler(async (req, res) => {
  const usuario = await buscar(req.params.id);
  if (usuario.id === req.usuario.id) throw httpError('Para tu propia contraseña usá «Mi contraseña».');
  const passwordTemporal = generarPasswordTemporal();
  await usuario.update({
    passwordHash: await bcrypt.hash(passwordTemporal, 12),
    debeCambiarPassword: true,
    sesionVersion: usuario.sesionVersion + 1,
  });
  if (req.body.enviarMail) avisar({ usuario, passwordTemporal, motivo: 'restablecer' });
  res.json({ usuario: publico(usuario), passwordTemporal, mailEnviado: Boolean(req.body.enviarMail) });
});
