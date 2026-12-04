import { Navigate, Outlet } from 'react-router-dom';
import { esDocente, useAuth } from '../context/AuthContext.jsx';

// Secciones solo de administración: a un docente lo lleva a sus capacitaciones
function SoloAdministracion() {
  const { usuario } = useAuth();
  if (esDocente(usuario)) return <Navigate to="/admin/capacitaciones" replace />;
  return <Outlet />;
}

export default SoloAdministracion;
