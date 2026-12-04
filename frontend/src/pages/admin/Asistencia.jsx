import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { getInscripciones, marcarAsistencia } from '../../api/inscripciones.api.js';
import { emitirCertificados, getZipCapacitacion } from '../../api/certificados.api.js';
import { descargar } from '../../utils/archivosNavegador.js';
import { mensajeDeError } from '../../api/axios.js';
import { esDocente, useAuth } from '../../context/AuthContext.jsx';
import Pestanas from '../../components/capacitaciones/Pestanas.jsx';
import { formatearFechaCorta } from '../../utils/formato.js';
import './GestionInscriptos.css';

const resumen = (asistidas, total, minimo) => {
  const requeridas = Math.ceil((total * minimo) / 100);
  return { asistidas, totalClases: total, requeridas, cumple: total > 0 && asistidas >= requeridas };
};

// Grilla de asistencia: personas en filas, clases en columnas. Cada tilde se guarda en el momento.
function Asistencia() {
  const { id } = useParams();
  const { usuario } = useAuth();
  // Un docente ve nombre y organización, sin acceso a la ficha de cada persona ni a los certificados
  const docente = esDocente(usuario);
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');
  const [emitiendo, setEmitiendo] = useState(false);
  const [bajando, setBajando] = useState(false);

  useEffect(() => {
    getInscripciones(id)
      .then(setDatos)
      .catch((err) => setError(mensajeDeError(err)));
  }, [id]);

  // Cambia la grilla en pantalla al instante y la guarda; si falla, vuelve atrás y avisa
  const aplicar = (cambio) => {
    setDatos((actual) => {
      const { clases, asistenciaMinima } = actual.capacitacion;
      const inscripciones = actual.inscripciones.map((i) => {
        if (cambio.inscripcionId && i.id !== cambio.inscripcionId) return i;
        const otras = i.clasesAsistidas.filter((c) => c !== cambio.claseId);
        const clasesAsistidas = cambio.presente ? [...otras, cambio.claseId] : otras;
        return { ...i, clasesAsistidas, asistencia: resumen(clasesAsistidas.length, clases.length, asistenciaMinima) };
      });
      return { ...actual, inscripciones };
    });
  };

  const marcar = async (cambio) => {
    const anterior = datos;
    setError('');
    aplicar(cambio);
    try {
      await marcarAsistencia(id, cambio);
    } catch (err) {
      setDatos(anterior);
      setError(mensajeDeError(err, 'No se pudo guardar la asistencia. Probá de nuevo.'));
    }
  };

  // Habilitada (sin costo o pago confirmado) y con la asistencia mínima: puede recibir certificado
  const habilitada = (i) => ['sin_costo', 'confirmado'].includes(i.estadoVisible);
  // Si la encuesta es obligatoria para el certificado, también hace falta haberla respondido
  const pideEncuesta = (c) => Boolean(c.encuesta && c.encuestaObligatoria && c.entregaCertificado);
  const respondio = (i) => !pideEncuesta(datos.capacitacion) || Boolean(i.encuestaRespondidaAt);
  const listos = datos
    ? datos.inscripciones.filter((i) => habilitada(i) && i.asistencia.cumple && respondio(i) && !i.codigoCertificado)
    : [];
  const emitidos = datos ? datos.inscripciones.filter((i) => i.codigoCertificado).length : 0;

  const emitir = async () => {
    const n = listos.length;
    if (!window.confirm(`¿Emitir ${n} ${n === 1 ? 'certificado' : 'certificados'} y avisar por mail?`)) return;
    setEmitiendo(true);
    setError('');
    try {
      const r = await emitirCertificados(id);
      setAviso(r.emitidos === 1 ? 'Se emitió 1 certificado.' : `Se emitieron ${r.emitidos} certificados.`);
      setDatos(await getInscripciones(id));
    } catch (err) {
      setError(mensajeDeError(err));
    } finally {
      setEmitiendo(false);
    }
  };

  // Todos los certificados emitidos, en un ZIP (los PDF se arman en el momento: puede tardar unos segundos)
  const bajarTodos = async () => {
    setBajando(true);
    setError('');
    try {
      descargar(await getZipCapacitacion(id), `certificados-${datos.capacitacion.nombre}.zip`);
    } catch (err) {
      setError(mensajeDeError(err));
    } finally {
      setBajando(false);
    }
  };

  if (!datos) return error ? <p className="mensaje-error">{error}</p> : <p className="texto-suave">Cargando…</p>;

  const { capacitacion, inscripciones } = datos;
  const { clases } = capacitacion;
  const todosPresentes = (claseId) =>
    inscripciones.length > 0 && inscripciones.every((i) => i.clasesAsistidas.includes(claseId));

  return (
    <section>
      <p>
        <Link to="/admin/capacitaciones">Volver a capacitaciones</Link>
      </p>
      <h1>{capacitacion.nombre}</h1>
      <Pestanas id={id} inscriptos={capacitacion.inscriptos} />

      {capacitacion.entregaCertificado && (
        <div className="asistencia__certificados">
          <p className="gestion__resumen">
            <strong>Certificados:</strong> {emitidos} {emitidos === 1 ? 'emitido' : 'emitidos'}
            {listos.length > 0 &&
              `, ${listos.length} ${listos.length === 1 ? 'persona lista' : 'personas listas'} para emitir`}
            .
          </p>
          <div className="gestion__acciones">
            {emitidos > 0 && (
              <button type="button" className="boton boton--secundario" onClick={bajarTodos} disabled={bajando}>
                {bajando ? 'Preparando el ZIP…' : 'Descargar todos (ZIP)'}
              </button>
            )}
            <button type="button" className="boton" onClick={emitir} disabled={listos.length === 0 || emitiendo}>
              {emitiendo ? 'Emitiendo…' : `Emitir certificados${listos.length ? ` (${listos.length})` : ''}`}
            </button>
          </div>
        </div>
      )}
      {aviso && (
        <p className="mensaje-ok" role="status">
          {aviso}
        </p>
      )}
      {capacitacion.entregaCertificado && (
        <p className="texto-suave">
          Para el certificado hace falta tener la inscripción habilitada (sin costo o con el pago confirmado)
          {pideEncuesta(capacitacion) ? ', haber respondido la encuesta' : ''} y el {capacitacion.asistenciaMinima}% de
          asistencia: al menos {Math.ceil((clases.length * capacitacion.asistenciaMinima) / 100)} de {clases.length}{' '}
          {clases.length === 1 ? 'clase' : 'clases'}.
          {pideEncuesta(capacitacion) &&
            ' Quien responde la encuesta después de emitidos los certificados recibe el suyo en el momento.'}
        </p>
      )}
      {error && (
        <p className="mensaje-error" role="alert">
          {error}
        </p>
      )}

      {inscripciones.length === 0 ? (
        <p className="texto-suave">Todavía no hay personas inscriptas.</p>
      ) : (
        <div className="tabla-contenedor">
          <table className="tabla asistencia">
            <thead>
              <tr>
                <th>Persona</th>
                {clases.map((c, n) => (
                  <th key={c.id}>
                    <span className="asistencia__clase">
                      Clase {n + 1}
                      <span className="asistencia__fecha">{formatearFechaCorta(c.fecha).slice(0, 5)}</span>
                      <button
                        type="button"
                        className="asistencia__todos"
                        onClick={() => marcar({ claseId: c.id, presente: !todosPresentes(c.id), todos: true })}
                      >
                        {todosPresentes(c.id) ? 'Quitar todos' : 'Marcar todos'}
                      </button>
                    </span>
                  </th>
                ))}
                <th>Total</th>
                {capacitacion.entregaCertificado && <th>Certificado</th>}
              </tr>
            </thead>
            <tbody>
              {inscripciones.map((i) => (
                <tr key={i.id}>
                  <td>
                    {docente ? (
                      <span>
                        {i.apellido}, {i.nombre}
                      </span>
                    ) : (
                      <Link to={`/admin/capacitaciones/${id}/inscriptos/${i.id}`}>
                        {i.apellido}, {i.nombre}
                      </Link>
                    )}
                    <span className="tabla__secundario">{i.organizacion}</span>
                  </td>
                  {clases.map((c, n) => {
                    const presente = i.clasesAsistidas.includes(c.id);
                    return (
                      <td key={c.id}>
                        <input
                          type="checkbox"
                          checked={presente}
                          onChange={() => marcar({ inscripcionId: i.id, claseId: c.id, presente: !presente })}
                          aria-label={`${i.nombre} ${i.apellido}, clase ${n + 1}`}
                        />
                      </td>
                    );
                  })}
                  <td className="asistencia__total">
                    {i.asistencia.asistidas}/{i.asistencia.totalClases}
                  </td>
                  {capacitacion.entregaCertificado && (
                    <td>
                      {i.codigoCertificado ? (
                        <span className="estado estado--publicada">Emitido</span>
                      ) : i.asistencia.cumple && habilitada(i) && !respondio(i) ? (
                        <span className="texto-suave" title="Todavía no respondió la encuesta">
                          Falta encuesta
                        </span>
                      ) : i.asistencia.cumple && habilitada(i) ? (
                        <span className="estado estado--atencion">Listo</span>
                      ) : i.asistencia.cumple ? (
                        <span className="texto-suave" title="Falta confirmar el pago">
                          Pago pendiente
                        </span>
                      ) : (
                        <span className="texto-suave">No</span>
                      )}
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export default Asistencia;
