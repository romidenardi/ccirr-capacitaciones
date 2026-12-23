import { Routes, Route } from 'react-router-dom';
import Layout from '../components/layout/Layout.jsx';
import RutaProtegida from './RutaProtegida.jsx';
import SoloAdministracion from './SoloAdministracion.jsx';
import Inicio from '../pages/Inicio.jsx';
import Login from '../pages/Login.jsx';
import Capacitaciones from '../pages/admin/Capacitaciones.jsx';
import CapacitacionForm from '../pages/admin/CapacitacionForm.jsx';
import Inscriptos from '../pages/admin/Inscriptos.jsx';
import InscripcionDetalle from '../pages/admin/InscripcionDetalle.jsx';
import Asistencia from '../pages/admin/Asistencia.jsx';
import Usuarios from '../pages/admin/Usuarios.jsx';
import Mails from '../pages/admin/Mails.jsx';
import Material from '../pages/admin/Material.jsx';
import Encuesta from '../pages/admin/Encuesta.jsx';
import Certificados from '../pages/admin/Certificados.jsx';
import Validar from '../pages/publico/Validar.jsx';
import PortalEmpresa from '../pages/empresas/PortalEmpresa.jsx';
import CambiarPassword from '../pages/CambiarPassword.jsx';
import Inscripcion from '../pages/publico/Inscripcion.jsx';
import MiInscripcion from '../pages/asistentes/MiInscripcion.jsx';
import AccesoEmpresas from '../pages/empresas/Empresas.jsx';
import Empresas from '../pages/admin/Empresas.jsx';
import EmpresaForm from '../pages/admin/EmpresaForm.jsx';
import ImportarSocios from '../pages/admin/ImportarSocios.jsx';
import NoEncontrada from '../pages/NoEncontrada.jsx';

function AppRoutes() {
  return (
    <Routes>
      <Route element={<Layout />}>
        {/* Pantallas públicas */}
        <Route path="/" element={<Inicio />} />
        <Route path="/login" element={<Login />} />
        <Route path="/inscripcion/:slug" element={<Inscripcion />} />
        <Route path="/mi-inscripcion" element={<MiInscripcion />} />
        <Route path="/mi-inscripcion/:token" element={<MiInscripcion />} />
        <Route path="/validar" element={<Validar />} />
        <Route path="/validar/:codigo" element={<Validar />} />
        <Route path="/acceso-empresas" element={<AccesoEmpresas />} />
        <Route path="/empresa/:token" element={<PortalEmpresa />} />

        {/* Administración: piden sesión iniciada */}
        <Route element={<RutaProtegida />}>
          {/* Para administración y docentes (un docente ve solo sus capacitaciones) */}
          <Route path="/cuenta/contrasena" element={<CambiarPassword />} />
          <Route path="/admin/capacitaciones" element={<Capacitaciones />} />
          <Route path="/admin/capacitaciones/:id/asistencia" element={<Asistencia />} />
          <Route path="/admin/capacitaciones/:id/material" element={<Material />} />

          {/* Solo administración */}
          <Route element={<SoloAdministracion />}>
            <Route path="/admin/usuarios" element={<Usuarios />} />
            <Route path="/admin/mails" element={<Mails />} />
            <Route path="/admin/certificados" element={<Certificados />} />
            <Route path="/admin/capacitaciones/nueva" element={<CapacitacionForm />} />
            <Route path="/admin/capacitaciones/:id" element={<CapacitacionForm />} />
            <Route path="/admin/capacitaciones/:id/inscriptos" element={<Inscriptos />} />
            <Route path="/admin/capacitaciones/:id/inscriptos/nueva" element={<InscripcionDetalle />} />
            <Route path="/admin/capacitaciones/:id/inscriptos/:inscripcionId" element={<InscripcionDetalle />} />
            <Route path="/admin/capacitaciones/:id/encuesta" element={<Encuesta />} />
            <Route path="/admin/empresas" element={<Empresas />} />
            <Route path="/admin/empresas/nueva" element={<EmpresaForm />} />
            <Route path="/admin/empresas/importar" element={<ImportarSocios />} />
            <Route path="/admin/empresas/:id" element={<EmpresaForm />} />
          </Route>
        </Route>

        <Route path="*" element={<NoEncontrada />} />
      </Route>
    </Routes>
  );
}

export default AppRoutes;
