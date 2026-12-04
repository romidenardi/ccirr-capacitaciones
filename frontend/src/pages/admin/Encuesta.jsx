import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { avisarEncuesta, getEncuesta, getExcelEncuesta, guardarPreguntas } from '../../api/encuesta.api.js';
import { mensajeDeError } from '../../api/axios.js';
import Pestanas from '../../components/capacitaciones/Pestanas.jsx';
import { descargar } from '../../utils/archivosNavegador.js';
import {
  EXTREMOS_PUNTAJE,
  MAXIMO_OPCIONES,
  MAXIMO_PREGUNTAS,
  TIPOS_PREGUNTA,
  aEditor,
  aEnvio,
  cambiarTipo,
  decimal,
  mover,
  porcentaje,
  preguntaVacia,
  preguntasSugeridas,
} from '../../utils/encuesta.js';
import './GestionInscriptos.css';
import './Encuesta.css';

const fechaHora = (iso) =>
  new Date(iso).toLocaleString('es-AR', {
    timeZone: 'America/Argentina/Buenos_Aires',
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
  });

const textoTipo = (tipo) => TIPOS_PREGUNTA.find((t) => t.valor === tipo)?.texto;

// Encuesta de satisfacción de una capacitación: preguntas, aviso por mail y resultados
function Encuesta() {
  const { id } = useParams();
  const [datos, setDatos] = useState(null);
  const [preguntas, setPreguntas] = useState([]);
  const [cambios, setCambios] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');

  const cargar = async () => {
    try {
      const respuesta = await getEncuesta(id);
      setDatos(respuesta);
      setPreguntas(aEditor(respuesta.preguntas));
      setCambios(false);
    } catch (err) {
      setError(mensajeDeError(err));
    }
  };

  useEffect(() => {
    cargar();
  }, [id]);

  const avisarResultado = (texto) => {
    setError('');
    setAviso(texto);
  };

  const editar = (nuevas) => {
    setPreguntas(nuevas);
    setCambios(true);
    setAviso('');
  };
  const cambiarPregunta = (indice, cambio) => editar(preguntas.map((p, n) => (n === indice ? { ...p, ...cambio } : p)));
  const cambiarOpcion = (indice, o, valor) =>
    cambiarPregunta(indice, { opciones: preguntas[indice].opciones.map((x, m) => (m === o ? valor : x)) });

  const guardar = async () => {
    setGuardando(true);
    setError('');
    try {
      const { preguntas: guardadas } = await guardarPreguntas(id, aEnvio(preguntas));
      setPreguntas(aEditor(guardadas));
      setDatos({ ...datos, preguntas: guardadas });
      setCambios(false);
      avisarResultado(
        guardadas.length
          ? `Se guardaron ${guardadas.length} ${guardadas.length === 1 ? 'pregunta' : 'preguntas'}.`
          : 'Se quitaron las preguntas.',
      );
    } catch (err) {
      setError(mensajeDeError(err));
    } finally {
      setGuardando(false);
    }
  };

  const avisar = async () => {
    const { pendientes } = datos;
    if (
      !window.confirm(
        `¿Enviar la encuesta a ${pendientes} ${pendientes === 1 ? 'persona' : 'personas'} que todavía no ${pendientes === 1 ? 'respondió' : 'respondieron'}?`,
      )
    )
      return;
    try {
      const { enviados } = await avisarEncuesta(id);
      avisarResultado(`Encuesta enviada a ${enviados} ${enviados === 1 ? 'persona' : 'personas'}.`);
    } catch (err) {
      setError(mensajeDeError(err));
    }
  };

  const bajarExcel = async () => {
    try {
      descargar(await getExcelEncuesta(id), `encuesta-${datos.capacitacion.nombre}.xlsx`);
    } catch (err) {
      setError(mensajeDeError(err));
    }
  };

  if (!datos) return error ? <p className="mensaje-error">{error}</p> : <p className="texto-suave">Cargando…</p>;

  const { capacitacion, respondidas, habilitadas, pendientes, disponible, disponibleDesde, resultados } = datos;
  const bloqueada = respondidas > 0;
  const guardadas = datos.preguntas.length;

  return (
    <section>
      <p>
        <Link to="/admin/capacitaciones">Volver a capacitaciones</Link>
      </p>
      <h1>{capacitacion.nombre}</h1>
      <Pestanas id={id} inscriptos={capacitacion.inscriptos} />

      {!capacitacion.encuesta && (
        <p className="mensaje-aviso">
          Esta capacitación no pide encuesta. Para pedirla, activá «Encuesta de satisfacción» en{' '}
          <Link to={`/admin/capacitaciones/${id}`}>Datos</Link>. Podés armar las preguntas antes.
        </p>
      )}

      {capacitacion.encuesta && (
        <div className="encabezado">
          <div className="gestion__resumen">
            <p className="encuesta__conteo">
              <strong>{respondidas}</strong> de {habilitadas}{' '}
              {habilitadas === 1 ? 'persona respondió' : 'personas respondieron'}
            </p>
            <p className="texto-suave">
              {!guardadas
                ? 'Todavía no tiene preguntas.'
                : disponible
                  ? 'Ya se puede responder desde «Mi inscripción».'
                  : disponibleDesde
                    ? `Se puede responder desde el ${fechaHora(disponibleDesde)}, cuando empieza la última clase.`
                    : 'Se puede responder desde que empieza la última clase.'}{' '}
              {capacitacion.requerida
                ? 'Responderla es obligatorio para recibir el certificado.'
                : 'Es opcional: no cambia la entrega del certificado.'}{' '}
              Las respuestas son anónimas.
            </p>
          </div>
          <div className="encuesta__botones">
            {respondidas > 0 && (
              <button type="button" className="boton boton--secundario" onClick={bajarExcel}>
                Descargar respuestas
              </button>
            )}
            <button
              type="button"
              className="boton"
              onClick={avisar}
              disabled={!disponible || !guardadas || pendientes === 0 || cambios}
            >
              Enviar por mail{pendientes > 0 && disponible ? ` (${pendientes})` : ''}
            </button>
          </div>
        </div>
      )}

      {error && (
        <p className="mensaje-error" role="alert">
          {error}
        </p>
      )}
      {aviso && (
        <p className="mensaje-ok" role="status">
          {aviso}
        </p>
      )}

      {respondidas > 0 && (
        <>
          <h2 className="encuesta__titulo">Resultados</h2>
          <ol className="resultados">
            {resultados.map((r) => (
              <li key={r.id} className="resultados__item">
                <div className="resultados__pregunta">
                  <strong>{r.texto}</strong>
                  <span className="tabla__secundario">
                    {r.respuestas} {r.respuestas === 1 ? 'respuesta' : 'respuestas'}
                  </span>
                </div>
                <Resultado resultado={r} />
              </li>
            ))}
          </ol>
        </>
      )}

      <h2 className="encuesta__titulo">Preguntas</h2>
      {bloqueada ? (
        <>
          <p className="texto-suave">
            Ya hay respuestas: las preguntas no se pueden cambiar para no mezclar resultados.
          </p>
          <ol className="encuesta__lectura">
            {datos.preguntas.map((p) => (
              <li key={p.id}>
                {p.texto}{' '}
                <span className="texto-suave">
                  ({textoTipo(p.tipo)}
                  {p.tipo === 'opcion' && `: ${p.opciones.join(', ')}`}
                  {!p.obligatoria && ', opcional'})
                </span>
              </li>
            ))}
          </ol>
        </>
      ) : (
        <>
          {preguntas.length === 0 && (
            <div className="encuesta__vacia">
              <p>Todavía no hay preguntas. Podés empezar con las sugeridas y cambiarlas, o armarlas desde cero.</p>
              <button type="button" className="boton boton--secundario" onClick={() => editar(preguntasSugeridas())}>
                Usar preguntas sugeridas
              </button>
            </div>
          )}
          <ol className="editor">
            {preguntas.map((p, n) => (
              <li key={p._clave} className="editor__pregunta">
                <div className="editor__cabecera">
                  <span className="editor__numero">Pregunta {n + 1}</span>
                  <div className="editor__acciones">
                    <button
                      type="button"
                      className="clase__accion"
                      onClick={() => editar(mover(preguntas, n, -1))}
                      disabled={n === 0}
                    >
                      Subir
                    </button>
                    <button
                      type="button"
                      className="clase__accion"
                      onClick={() => editar(mover(preguntas, n, 1))}
                      disabled={n === preguntas.length - 1}
                    >
                      Bajar
                    </button>
                    <button
                      type="button"
                      className="clase__accion clase__accion--quitar"
                      onClick={() => editar(preguntas.filter((_, m) => m !== n))}
                    >
                      Quitar
                    </button>
                  </div>
                </div>
                <div className="editor__campos">
                  <label className="campo editor__texto">
                    <span className="campo__etiqueta">Pregunta</span>
                    <input
                      value={p.texto}
                      onChange={(e) => cambiarPregunta(n, { texto: e.target.value })}
                      maxLength={300}
                    />
                  </label>
                  <label className="campo">
                    <span className="campo__etiqueta">Respuesta</span>
                    <select
                      value={p.tipo}
                      onChange={(e) => editar(preguntas.map((x, m) => (m === n ? cambiarTipo(x, e.target.value) : x)))}
                    >
                      {TIPOS_PREGUNTA.map((t) => (
                        <option key={t.valor} value={t.valor}>
                          {t.texto}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
                {p.tipo === 'opcion' && (
                  <div className="editor__opciones">
                    <span className="campo__etiqueta">Opciones</span>
                    {p.opciones.map((o, m) => (
                      <div key={m} className="editor__opcion">
                        <input
                          value={o}
                          onChange={(e) => cambiarOpcion(n, m, e.target.value)}
                          maxLength={120}
                          aria-label={`Opción ${m + 1}`}
                          placeholder={`Opción ${m + 1}`}
                        />
                        {p.opciones.length > 2 && (
                          <button
                            type="button"
                            className="clase__accion clase__accion--quitar"
                            onClick={() => cambiarPregunta(n, { opciones: p.opciones.filter((_, k) => k !== m) })}
                          >
                            Quitar
                          </button>
                        )}
                      </div>
                    ))}
                    {p.opciones.length < MAXIMO_OPCIONES && (
                      <button
                        type="button"
                        className="clase__accion"
                        onClick={() => cambiarPregunta(n, { opciones: [...p.opciones, ''] })}
                      >
                        Agregar opción
                      </button>
                    )}
                  </div>
                )}
                <label className="casilla">
                  <input
                    type="checkbox"
                    checked={p.obligatoria}
                    onChange={(e) => cambiarPregunta(n, { obligatoria: e.target.checked })}
                  />
                  Obligatoria
                </label>
              </li>
            ))}
          </ol>
          <div className="editor__pie">
            {preguntas.length < MAXIMO_PREGUNTAS && (
              <button
                type="button"
                className="boton boton--secundario"
                onClick={() => editar([...preguntas, preguntaVacia()])}
              >
                Agregar pregunta
              </button>
            )}
            <button type="button" className="boton" onClick={guardar} disabled={!cambios || guardando}>
              {guardando ? 'Guardando…' : 'Guardar preguntas'}
            </button>
            {cambios && <span className="texto-suave">Hay cambios sin guardar.</span>}
          </div>
        </>
      )}
    </section>
  );
}

// Barra horizontal con su cantidad y porcentaje
function Barra({ etiqueta, cantidad, total }) {
  const pct = porcentaje(cantidad, total);
  return (
    <div className="barra">
      <span className="barra__etiqueta">{etiqueta}</span>
      <span className="barra__pista" aria-hidden="true">
        <span className="barra__relleno" style={{ width: `${pct}%` }} />
      </span>
      <span className="barra__valor">
        {cantidad} <span className="texto-suave">({pct}%)</span>
      </span>
    </div>
  );
}

function Resultado({ resultado: r }) {
  const [todos, setTodos] = useState(false);
  if (r.tipo === 'puntaje') {
    return (
      <div className="resultados__puntaje">
        <p className="resultados__promedio">
          <span className="resultados__numero">{decimal(r.promedio)}</span>{' '}
          <span className="texto-suave">de 5 en promedio</span>
        </p>
        <div className="resultados__barras">
          {[5, 4, 3, 2, 1].map((v) => (
            <Barra
              key={v}
              etiqueta={EXTREMOS_PUNTAJE[v] ? `${v} · ${EXTREMOS_PUNTAJE[v]}` : String(v)}
              cantidad={r.distribucion[v - 1]}
              total={r.respuestas}
            />
          ))}
        </div>
      </div>
    );
  }
  if (r.tipo === 'sino') {
    return (
      <div className="resultados__barras">
        <Barra etiqueta="Sí" cantidad={r.si} total={r.respuestas} />
        <Barra etiqueta="No" cantidad={r.no} total={r.respuestas} />
      </div>
    );
  }
  if (r.tipo === 'opcion') {
    return (
      <div className="resultados__barras">
        {r.opciones.map((o) => (
          <Barra key={o.opcion} etiqueta={o.opcion} cantidad={o.cantidad} total={r.respuestas} />
        ))}
      </div>
    );
  }
  if (!r.textos.length) return <p className="texto-suave">Nadie escribió una respuesta.</p>;
  const visibles = todos ? r.textos : r.textos.slice(0, 5);
  return (
    <>
      <ul className="resultados__textos">
        {visibles.map((t, n) => (
          <li key={n}>{t}</li>
        ))}
      </ul>
      {r.textos.length > 5 && (
        <button type="button" className="clase__accion" onClick={() => setTodos(!todos)}>
          {todos ? 'Ver menos' : `Ver las ${r.textos.length} respuestas`}
        </button>
      )}
    </>
  );
}

export default Encuesta;
