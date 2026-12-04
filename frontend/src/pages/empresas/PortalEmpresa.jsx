import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getPortalEmpresa, urlCertificadoEmpresa, urlZipEmpresa } from '../../api/publico.api.js';
import { mensajeDeError } from '../../api/axios.js';
import { formatearFechaCorta } from '../../utils/formato.js';
import './AccesoEmpresas.css';

// Portal de una empresa: /empresa/<token> (el link llega al mail de contacto)
function PortalEmpresa() {
  const { token } = useParams();
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    getPortalEmpresa(token)
      .then(setDatos)
      .catch((err) => setError(mensajeDeError(err)));
  }, [token]);

  if (error) {
    return (
      <section className="portal">
        <h1>Acceso empresas</h1>
        <p className="mensaje-error">{error}</p>
        <p>
          <Link to="/acceso-empresas">Pedir un link nuevo</Link>
        </p>
      </section>
    );
  }
  if (!datos) return <p className="texto-suave">Cargando…</p>;

  const periodo = (c) =>
    !c.desde
      ? ''
      : c.desde === c.hasta
        ? formatearFechaCorta(c.desde)
        : `${formatearFechaCorta(c.desde)} al ${formatearFechaCorta(c.hasta)}`;

  const certificadosDe = (c) => c.personas.filter((p) => p.certificado).length;
  const certificadosTotales = datos.capacitaciones.reduce((total, c) => total + certificadosDe(c), 0);

  return (
    <section className="portal">
      <h1>{datos.empresa.nombre}</h1>
      <p className="texto-suave">
        Capacitaciones del CCIRR con personas de tu equipo. Se muestran las inscripciones en las que cada persona aceptó
        compartir su asistencia y su certificado con la organización.
      </p>
      {certificadosTotales > 1 && (
        <p>
          <a href={urlZipEmpresa(token)} className="boton boton--secundario">
            Descargar todos los certificados (ZIP)
          </a>
        </p>
      )}

      {datos.capacitaciones.length === 0 ? (
        <p>Todavía no hay inscripciones para mostrar.</p>
      ) : (
        datos.capacitaciones.map((c) => (
          <div key={c.id} className="portal__capacitacion">
            <h2>{c.nombre}</h2>
            <p className="texto-suave portal__fechas">
              {periodo(c)}
              {c.estado === 'cancelada' && ' · Cancelada'}
              {certificadosDe(c) > 1 && (
                <>
                  {' · '}
                  <a href={urlZipEmpresa(token, c.id)}>Descargar sus {certificadosDe(c)} certificados (ZIP)</a>
                </>
              )}
            </p>
            <div className="tabla-contenedor">
              <table className="tabla">
                <thead>
                  <tr>
                    <th>Persona</th>
                    <th>Cargo</th>
                    <th>Asistencia</th>
                    {c.entregaCertificado && <th>Certificado</th>}
                  </tr>
                </thead>
                <tbody>
                  {c.personas.map((p) => (
                    <tr key={p.id}>
                      <td>
                        {p.apellido}, {p.nombre}
                      </td>
                      <td>{p.cargo || '—'}</td>
                      <td>
                        {p.asistidas} de {c.totalClases} {c.totalClases === 1 ? 'clase' : 'clases'}
                      </td>
                      {c.entregaCertificado && (
                        <td>
                          {p.certificado ? (
                            <a
                              href={urlCertificadoEmpresa(token, p.id)}
                              className="boton boton--secundario boton--chico"
                            >
                              Descargar
                            </a>
                          ) : (
                            <span className="texto-suave">Todavía no</span>
                          )}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))
      )}
    </section>
  );
}

export default PortalEmpresa;
