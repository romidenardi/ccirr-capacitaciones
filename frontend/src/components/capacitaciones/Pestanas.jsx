import { NavLink } from 'react-router-dom';
import { esDocente, useAuth } from '../../context/AuthContext.jsx';
import './Pestanas.css';

// Pestañas de una capacitación: datos, inscriptos, asistencia, material y encuesta
function Pestanas({ id, inscriptos }) {
  const { usuario } = useAuth();
  // Un docente solo trabaja con la asistencia y el material
  if (esDocente(usuario)) {
    return (
      <nav className="pestanas" aria-label="Secciones de la capacitación">
        <NavLink to={`/admin/capacitaciones/${id}/asistencia`}>Asistencia</NavLink>
        <NavLink to={`/admin/capacitaciones/${id}/material`}>Material</NavLink>
      </nav>
    );
  }
  return (
    <nav className="pestanas" aria-label="Secciones de la capacitación">
      <NavLink to={`/admin/capacitaciones/${id}`} end>
        Datos
      </NavLink>
      <NavLink to={`/admin/capacitaciones/${id}/inscriptos`}>
        Inscriptos{inscriptos !== undefined && <span className="pestanas__cantidad">{inscriptos}</span>}
      </NavLink>
      <NavLink to={`/admin/capacitaciones/${id}/asistencia`}>Asistencia</NavLink>
      <NavLink to={`/admin/capacitaciones/${id}/material`}>Material</NavLink>
      <NavLink to={`/admin/capacitaciones/${id}/encuesta`}>Encuesta</NavLink>
    </nav>
  );
}

export default Pestanas;
