import { useEffect, useState } from 'react';
import { getMails, enviarPrueba, reintentarMail } from '../../api/mails.api.js';
import { mensajeDeError } from '../../api/axios.js';
import { ESTADOS_MAIL, TIPOS_MAIL, fechaHora } from '../../utils/mails.js';
import './Empresas.css';
import './GestionInscriptos.css';

// Registro de mails: qué se envió, qué falló y prueba de envío
function Mails() {
  const [datos, setDatos] = useState(null);
  const [estado, setEstado] = useState('');
  const [error, setError] = useState('');
  const [prueba, setPrueba] = useState(null);
  const [probando, setProbando] = useState(false);

  const cargar = (filtro = estado) =>
    getMails(filtro)
      .then((d) => {
        setDatos(d);
        setError('');
      })
      .catch((err) => setError(mensajeDeError(err)));

  useEffect(() => {
    cargar(estado);
  }, [estado]);

  const probar = async () => {
    setProbando(true);
    setPrueba(null);
    try {
      setPrueba(await enviarPrueba());
      await cargar();
    } catch (err) {
      setPrueba({ estado: 'error', error: mensajeDeError(err) });
    } finally {
      setProbando(false);
    }
  };

  const reintentar = async (id) => {
    setError('');
    try {
      const r = await reintentarMail(id);
      if (r.estado === 'error') setError(`No se pudo enviar: ${r.error}`);
      await cargar();
    } catch (err) {
      setError(mensajeDeError(err));
    }
  };

  if (!datos) return error ? <p className="mensaje-error">{error}</p> : <p className="texto-suave">Cargando…</p>;

  const { configuracion, mails } = datos;

  return (
    <section>
      <div className="encabezado">
        <h1>Mails</h1>
        <button type="button" className="boton" onClick={probar} disabled={probando}>
          {probando ? 'Enviando…' : 'Enviarme un mail de prueba'}
        </button>
      </div>

      <p className="texto-suave">
        {configuracion.modo === 'smtp'
          ? `Los mails se envían como ${configuracion.remitente}.`
          : 'Modo de prueba: los mails no se envían, se muestran en la terminal del backend.'}
      </p>

      {prueba &&
        (prueba.estado === 'enviado' ? (
          <p className="mensaje-ok">
            Mail de prueba enviado a {prueba.destinatario}. Revisá tu casilla (y la carpeta de spam).
          </p>
        ) : (
          <p className="mensaje-error">No se pudo enviar el mail de prueba: {prueba.error}</p>
        ))}

      <div className="filtros">
        <label className="campo">
          <span className="campo__etiqueta">Mostrar</span>
          <select value={estado} onChange={(e) => setEstado(e.target.value)}>
            <option value="">Todos</option>
            <option value="error">Con error</option>
            <option value="enviado">Enviados</option>
            <option value="pendiente">Enviando</option>
          </select>
        </label>
      </div>

      {error && <p className="mensaje-error">{error}</p>}

      {mails.length === 0 ? (
        <p className="texto-suave">No hay mails para mostrar.</p>
      ) : (
        <div className="tabla-contenedor">
          <table className="tabla">
            <thead>
              <tr>
                <th>Fecha</th>
                <th>Para</th>
                <th>Mail</th>
                <th>Estado</th>
              </tr>
            </thead>
            <tbody>
              {mails.map((m) => (
                <tr key={m.id}>
                  <td>{fechaHora(m.createdAt)}</td>
                  <td>{m.destinatario}</td>
                  <td>
                    {m.asunto}
                    <span className="tabla__secundario">{TIPOS_MAIL[m.tipo]}</span>
                  </td>
                  <td>
                    <span className={`estado ${ESTADOS_MAIL[m.estado].clase}`}>{ESTADOS_MAIL[m.estado].texto}</span>
                    {m.estado === 'error' && (
                      <>
                        <span className="tabla__secundario">{m.error}</span>
                        <button type="button" className="clase__accion" onClick={() => reintentar(m.id)}>
                          Reintentar
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="texto-suave filtros__total">Se muestran los últimos 200 mails.</p>
        </div>
      )}
    </section>
  );
}

export default Mails;
