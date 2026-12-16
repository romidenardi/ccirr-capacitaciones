import { NavLink, Outlet } from 'react-router-dom';
import { esDocente, useAuth } from '../../context/AuthContext.jsx';
import './Layout.css';

// Estructura común a todas las pantallas: barra superior institucional, contenido y pie.
// Con sesión de administración, la barra muestra las secciones de gestión; sin sesión, los accesos públicos.
function Layout() {
  const { usuario, logout } = useAuth();

  return (
    <div className="layout">
      <header className="layout__barra">
        <div className="contenedor layout__barra-interior">
          <NavLink to="/" className="layout__marca">
            <img
              src="/logo-ccirr.png"
              alt="Centro Comercial e Industrial de Rafaela y la Región"
              className="layout__marca-logo"
              width="48"
              height="48"
            />
            <span className="layout__marca-seccion">Capacitaciones</span>
          </NavLink>
          <nav className="layout__nav" aria-label="Secciones">
            {usuario ? (
              <>
                <NavLink to="/admin/capacitaciones">
                  {esDocente(usuario) ? 'Mis capacitaciones' : 'Capacitaciones'}
                </NavLink>
                {!esDocente(usuario) && (
                  <>
                    <NavLink to="/admin/empresas">Empresas</NavLink>
                    <NavLink to="/admin/usuarios">Usuarios</NavLink>
                    <NavLink to="/admin/mails">Mails</NavLink>
                    <NavLink to="/admin/certificados">Certificados</NavLink>
                  </>
                )}
                <NavLink to="/cuenta/contrasena" title={`Sesión de ${usuario.nombre}`}>
                  Mi contraseña
                </NavLink>
                <button type="button" className="layout__salir" onClick={logout}>
                  Salir
                </button>
              </>
            ) : (
              <>
                <NavLink to="/mi-inscripcion">Mi inscripción</NavLink>
                <NavLink to="/acceso-empresas">Acceso empresas</NavLink>
                <NavLink to="/validar">Validar certificado</NavLink>
                <NavLink to="/login">Ingresar</NavLink>
              </>
            )}
          </nav>
        </div>
      </header>

      <main className="layout__contenido contenedor">
        <Outlet />
      </main>

      <footer className="layout__pie">
        <div className="contenedor">Centro Comercial e Industrial de Rafaela y la Región</div>
      </footer>
    </div>
  );
}

export default Layout;
