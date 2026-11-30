import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  agregarLink,
  avisarMaterial,
  borrarMaterial,
  getArchivoMaterial,
  getMateriales,
  renombrarMaterial,
  subirArchivo,
} from '../../api/materiales.api.js';
import { mensajeDeError } from '../../api/axios.js';
import Pestanas from '../../components/capacitaciones/Pestanas.jsx';
import { descargar } from '../../utils/archivosNavegador.js';
import { formatearTamano } from '../../utils/formato.js';
import './GestionInscriptos.css';
import './Material.css';

const MAXIMO = 25 * 1024 * 1024;

// Material de una capacitación: archivos y links para las personas inscriptas
function Material() {
  const { id } = useParams();
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');
  const [archivo, setArchivo] = useState(null);
  const [tituloArchivo, setTituloArchivo] = useState('');
  const [progreso, setProgreso] = useState(null);
  const [link, setLink] = useState({ titulo: '', url: '' });
  const [editando, setEditando] = useState(null); // { id, titulo }

  const cargar = () =>
    getMateriales(id)
      .then(setDatos)
      .catch((err) => setError(mensajeDeError(err)));

  useEffect(() => {
    cargar();
  }, [id]);

  const avisarResultado = (texto) => {
    setError('');
    setAviso(texto);
  };

  const elegir = (event) => {
    const elegido = event.target.files[0] || null;
    setError('');
    if (elegido && elegido.size > MAXIMO) {
      event.target.value = '';
      setArchivo(null);
      return setError('El archivo supera los 25 MB. Para archivos más grandes, subilo a Drive y cargá el link.');
    }
    setArchivo(elegido);
    if (elegido && !tituloArchivo) setTituloArchivo(elegido.name.replace(/\.[^.]+$/, ''));
  };

  const subir = async (event) => {
    event.preventDefault();
    if (!archivo) return setError('Elegí un archivo.');
    setProgreso(0);
    try {
      await subirArchivo(id, archivo, tituloArchivo, setProgreso);
      avisarResultado(`Se subió «${tituloArchivo || archivo.name}».`);
      setArchivo(null);
      setTituloArchivo('');
      event.target.reset();
      await cargar();
    } catch (err) {
      setError(mensajeDeError(err));
    } finally {
      setProgreso(null);
    }
  };

  const guardarLink = async (event) => {
    event.preventDefault();
    try {
      await agregarLink(id, link.titulo, link.url);
      avisarResultado(`Se agregó el link «${link.titulo}».`);
      setLink({ titulo: '', url: '' });
      await cargar();
    } catch (err) {
      setError(mensajeDeError(err));
    }
  };

  const renombrar = async () => {
    try {
      await renombrarMaterial(editando.id, editando.titulo);
      setEditando(null);
      await cargar();
    } catch (err) {
      setError(mensajeDeError(err));
    }
  };

  const borrar = async (m) => {
    if (!window.confirm(`¿Borrar «${m.titulo}»? Las personas inscriptas dejan de verlo.`)) return;
    try {
      await borrarMaterial(m.id);
      avisarResultado(`Se borró «${m.titulo}».`);
      await cargar();
    } catch (err) {
      setError(mensajeDeError(err));
    }
  };

  const bajar = async (m) => {
    try {
      descargar(await getArchivoMaterial(m.id), m.nombreArchivo);
    } catch (err) {
      setError(mensajeDeError(err));
    }
  };

  const avisar = async () => {
    const { habilitadas } = datos.capacitacion;
    if (!window.confirm(`¿Enviar el aviso de material a ${habilitadas} ${habilitadas === 1 ? 'persona' : 'personas'}?`))
      return;
    try {
      const { enviados } = await avisarMaterial(id);
      avisarResultado(`Aviso enviado a ${enviados} ${enviados === 1 ? 'persona' : 'personas'}.`);
    } catch (err) {
      setError(mensajeDeError(err));
    }
  };

  if (!datos) return error ? <p className="mensaje-error">{error}</p> : <p className="texto-suave">Cargando…</p>;

  const { capacitacion, materiales } = datos;
  const sinHabilitar = capacitacion.inscriptos - capacitacion.habilitadas;

  return (
    <section>
      <p>
        <Link to="/admin/capacitaciones">Volver a capacitaciones</Link>
      </p>
      <h1>{capacitacion.nombre}</h1>
      <Pestanas id={id} inscriptos={capacitacion.inscriptos} />

      <div className="encabezado">
        <p className="texto-suave gestion__resumen">
          Las personas inscriptas lo ven y lo descargan desde «Mi inscripción», cuando su inscripción está habilitada
          (sin costo o con el pago confirmado).
        </p>
        <button
          type="button"
          className="boton"
          onClick={avisar}
          disabled={materiales.length === 0 || capacitacion.habilitadas === 0}
        >
          Avisar por mail
        </button>
      </div>
      {sinHabilitar > 0 && (
        <p className="texto-suave">
          {sinHabilitar} {sinHabilitar === 1 ? 'persona tiene' : 'personas tienen'} el pago sin confirmar: no{' '}
          {sinHabilitar === 1 ? 'recibe' : 'reciben'} el aviso ni {sinHabilitar === 1 ? 've' : 'ven'} el material hasta
          que se confirme.
        </p>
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

      {materiales.length === 0 ? (
        <p className="texto-suave">Todavía no hay material cargado.</p>
      ) : (
        <ul className="materiales">
          {materiales.map((m) => (
            <li key={m.id} className="materiales__item">
              <span className="materiales__tipo">{m.tipo === 'link' ? 'Link' : m.nombreArchivo.split('.').pop()}</span>
              <div className="materiales__datos">
                {editando?.id === m.id ? (
                  <div className="materiales__editar">
                    <input
                      value={editando.titulo}
                      onChange={(e) => setEditando({ ...editando, titulo: e.target.value })}
                      aria-label="Título"
                      maxLength={200}
                    />
                    <button type="button" className="boton boton--chico" onClick={renombrar}>
                      Guardar
                    </button>
                    <button type="button" className="clase__accion" onClick={() => setEditando(null)}>
                      Cancelar
                    </button>
                  </div>
                ) : (
                  <strong>{m.titulo}</strong>
                )}
                <span className="tabla__secundario">
                  {m.tipo === 'link' ? m.url : `${m.nombreArchivo} · ${formatearTamano(m.tamano)}`}
                </span>
              </div>
              <div className="materiales__acciones">
                {m.tipo === 'link' ? (
                  <a href={m.url} target="_blank" rel="noreferrer" className="clase__accion">
                    Abrir
                  </a>
                ) : (
                  <button type="button" className="clase__accion" onClick={() => bajar(m)}>
                    Descargar
                  </button>
                )}
                <button
                  type="button"
                  className="clase__accion"
                  onClick={() => setEditando({ id: m.id, titulo: m.titulo })}
                >
                  Cambiar título
                </button>
                <button type="button" className="clase__accion clase__accion--quitar" onClick={() => borrar(m)}>
                  Borrar
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <div className="materiales__alta">
        <form onSubmit={subir} className="materiales__form" noValidate>
          <h2>Subir un archivo</h2>
          <label className="campo">
            <span className="campo__etiqueta">Archivo</span>
            <input
              type="file"
              accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.zip,image/jpeg,image/png,image/webp"
              onChange={elegir}
            />
            <span className="campo__ayuda">PDF, Word, Excel, PowerPoint, imágenes o ZIP, hasta 25 MB.</span>
          </label>
          <label className="campo">
            <span className="campo__etiqueta">Título</span>
            <input value={tituloArchivo} onChange={(e) => setTituloArchivo(e.target.value)} maxLength={200} />
          </label>
          <button type="submit" className="boton" disabled={!archivo || progreso !== null}>
            {progreso !== null ? `Subiendo… ${progreso}%` : 'Subir archivo'}
          </button>
        </form>

        <form onSubmit={guardarLink} className="materiales__form" noValidate>
          <h2>Agregar un link</h2>
          <label className="campo">
            <span className="campo__etiqueta">Link</span>
            <input
              type="url"
              value={link.url}
              onChange={(e) => setLink({ ...link, url: e.target.value })}
              placeholder="https://"
            />
            <span className="campo__ayuda">Por ejemplo, una grabación o una carpeta de Drive.</span>
          </label>
          <label className="campo">
            <span className="campo__etiqueta">Título</span>
            <input value={link.titulo} onChange={(e) => setLink({ ...link, titulo: e.target.value })} maxLength={200} />
          </label>
          <button type="submit" className="boton" disabled={!link.url || !link.titulo}>
            Agregar link
          </button>
        </form>
      </div>
    </section>
  );
}

export default Material;
