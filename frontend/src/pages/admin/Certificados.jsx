import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  createFirmante,
  createLogo,
  deleteFirmante,
  deleteLogo,
  getFirmantes,
  getImagenFirmante,
  getImagenLogo,
  getLogos,
  updateFirmante,
} from '../../api/certificados.api.js';
import { mensajeDeError } from '../../api/axios.js';
import ImagenPrivada from '../../components/certificados/ImagenPrivada.jsx';
import './Certificados.css';

const VACIO_FIRMANTE = { nombre: '', cargo: '', porDefecto: false, imagen: null };

// Firmantes y logos que se usan en los certificados
function Certificados() {
  const [firmantes, setFirmantes] = useState([]);
  const [logos, setLogos] = useState([]);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');
  const [nuevoFirmante, setNuevoFirmante] = useState(VACIO_FIRMANTE);
  const [nuevoLogo, setNuevoLogo] = useState({ nombre: '', imagen: null });
  const [version, setVersion] = useState(0); // fuerza recargar las imágenes tras un cambio

  const cargar = useCallback(async () => {
    try {
      const [f, l] = await Promise.all([getFirmantes(), getLogos()]);
      setFirmantes(f);
      setLogos(l);
      setVersion((v) => v + 1);
    } catch (err) {
      setError(mensajeDeError(err));
    }
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const ejecutar = async (accion, mensaje) => {
    setError('');
    setAviso('');
    try {
      await accion();
      setAviso(mensaje);
      await cargar();
      return true;
    } catch (err) {
      setError(mensajeDeError(err));
      return false;
    }
  };

  const agregarFirmante = async (event) => {
    event.preventDefault();
    const form = event.target;
    if (await ejecutar(() => createFirmante(nuevoFirmante), `Se agregó a ${nuevoFirmante.nombre}.`)) {
      setNuevoFirmante(VACIO_FIRMANTE);
      form.reset();
    }
  };

  const agregarLogo = async (event) => {
    event.preventDefault();
    const form = event.target;
    if (await ejecutar(() => createLogo(nuevoLogo), `Se agregó el logo «${nuevoLogo.nombre}».`)) {
      setNuevoLogo({ nombre: '', imagen: null });
      form.reset();
    }
  };

  const reemplazarFirma = (f) => (event) => {
    const imagen = event.target.files[0];
    event.target.value = '';
    if (imagen) ejecutar(() => updateFirmante(f.id, { imagen }), `Se actualizó la firma de ${f.nombre}.`);
  };

  return (
    <section className="certificados">
      <h1>Certificados</h1>
      <p className="texto-suave">
        Firmantes y logos para los certificados. En cada capacitación elegís cuáles lleva su certificado. El logo del
        CCIRR va siempre. Los certificados se validan en <Link to="/validar">la página de validación</Link>.
      </p>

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

      <h2>Firmantes</h2>
      {firmantes.length === 0 ? (
        <p className="texto-suave">Todavía no hay firmantes cargados.</p>
      ) : (
        <ul className="certificados__lista">
          {firmantes.map((f) => (
            <li key={`${f.id}-${version}`} className="certificados__item">
              {f.tieneImagen ? (
                <ImagenPrivada
                  pedir={() => getImagenFirmante(f.id)}
                  alt={`Firma de ${f.nombre}`}
                  className="certificados__imagen"
                />
              ) : (
                <span className="certificados__imagen certificados__imagen--vacia">Sin firma</span>
              )}
              <div className="certificados__datos">
                <strong>{f.nombre}</strong>
                <span className="texto-suave">{f.cargo}</span>
                <label className="casilla">
                  <input
                    type="checkbox"
                    checked={f.porDefecto}
                    onChange={(e) =>
                      ejecutar(
                        () => updateFirmante(f.id, { porDefecto: e.target.checked }),
                        e.target.checked
                          ? `${f.nombre} se va a proponer en las capacitaciones nuevas.`
                          : `${f.nombre} ya no se propone por defecto.`,
                      )
                    }
                  />
                  Firma por defecto
                </label>
              </div>
              <div className="certificados__acciones">
                <label className="clase__accion">
                  {f.tieneImagen ? 'Cambiar firma' : 'Subir firma'}
                  <input type="file" accept="image/png,image/jpeg" onChange={reemplazarFirma(f)} hidden />
                </label>
                <button
                  type="button"
                  className="clase__accion clase__accion--quitar"
                  onClick={() =>
                    window.confirm(`¿Borrar a ${f.nombre}? Deja de aparecer en los certificados.`) &&
                    ejecutar(() => deleteFirmante(f.id), `Se borró a ${f.nombre}.`)
                  }
                >
                  Borrar
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <form className="certificados__form" onSubmit={agregarFirmante} noValidate>
        <h3>Agregar firmante</h3>
        <label className="campo">
          <span className="campo__etiqueta">Nombre</span>
          <input
            value={nuevoFirmante.nombre}
            onChange={(e) => setNuevoFirmante({ ...nuevoFirmante, nombre: e.target.value })}
          />
        </label>
        <label className="campo">
          <span className="campo__etiqueta">Cargo</span>
          <input
            value={nuevoFirmante.cargo}
            onChange={(e) => setNuevoFirmante({ ...nuevoFirmante, cargo: e.target.value })}
            placeholder="Por ejemplo: Presidente del CCIRR"
          />
        </label>
        <label className="campo">
          <span className="campo__etiqueta">Firma escaneada (opcional)</span>
          <input
            type="file"
            accept="image/png,image/jpeg"
            onChange={(e) => setNuevoFirmante({ ...nuevoFirmante, imagen: e.target.files[0] || null })}
          />
          <span className="campo__ayuda">
            PNG con fondo transparente, idealmente. Sin firma, se imprime solo la línea.
          </span>
        </label>
        <label className="casilla">
          <input
            type="checkbox"
            checked={nuevoFirmante.porDefecto}
            onChange={(e) => setNuevoFirmante({ ...nuevoFirmante, porDefecto: e.target.checked })}
          />
          Firma por defecto en las capacitaciones nuevas
        </label>
        <button type="submit" className="boton" disabled={!nuevoFirmante.nombre || !nuevoFirmante.cargo}>
          Agregar firmante
        </button>
      </form>

      <h2>Logos adicionales</h2>
      {logos.length === 0 ? (
        <p className="texto-suave">Todavía no hay logos adicionales.</p>
      ) : (
        <ul className="certificados__lista">
          {logos.map((l) => (
            <li key={`${l.id}-${version}`} className="certificados__item">
              <ImagenPrivada pedir={() => getImagenLogo(l.id)} alt={l.nombre} className="certificados__imagen" />
              <div className="certificados__datos">
                <strong>{l.nombre}</strong>
              </div>
              <div className="certificados__acciones">
                <button
                  type="button"
                  className="clase__accion clase__accion--quitar"
                  onClick={() =>
                    window.confirm(`¿Borrar el logo «${l.nombre}»?`) &&
                    ejecutar(() => deleteLogo(l.id), `Se borró el logo «${l.nombre}».`)
                  }
                >
                  Borrar
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <form className="certificados__form" onSubmit={agregarLogo} noValidate>
        <h3>Agregar logo</h3>
        <label className="campo">
          <span className="campo__etiqueta">Nombre</span>
          <input
            value={nuevoLogo.nombre}
            onChange={(e) => setNuevoLogo({ ...nuevoLogo, nombre: e.target.value })}
            placeholder="Por ejemplo: Universidad Nacional de Rafaela"
          />
        </label>
        <label className="campo">
          <span className="campo__etiqueta">Imagen</span>
          <input
            type="file"
            accept="image/png,image/jpeg"
            onChange={(e) => setNuevoLogo({ ...nuevoLogo, imagen: e.target.files[0] || null })}
          />
          <span className="campo__ayuda">PNG o JPG.</span>
        </label>
        <button type="submit" className="boton" disabled={!nuevoLogo.nombre || !nuevoLogo.imagen}>
          Agregar logo
        </button>
      </form>
    </section>
  );
}

export default Certificados;
