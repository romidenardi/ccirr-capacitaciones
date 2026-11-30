import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { validarCertificado } from '../../api/publico.api.js';
import { mensajeDeError } from '../../api/axios.js';
import { formatearFechaCorta } from '../../utils/formato.js';
import './Validar.css';

// Validación pública de certificados: /validar o /validar/<código> (el link impreso en cada certificado)
function Validar() {
  const { codigo } = useParams();
  const navigate = useNavigate();
  const [texto, setTexto] = useState(codigo || '');
  const [resultado, setResultado] = useState(null);
  const [error, setError] = useState('');
  const [buscando, setBuscando] = useState(false);

  useEffect(() => {
    if (!codigo) return;
    setBuscando(true);
    setResultado(null);
    setError('');
    validarCertificado(codigo)
      .then(setResultado)
      .catch((err) => setError(mensajeDeError(err)))
      .finally(() => setBuscando(false));
  }, [codigo]);

  const buscar = (event) => {
    event.preventDefault();
    const limpio = texto.trim().toUpperCase();
    if (limpio) navigate(`/validar/${limpio}`);
  };

  const periodo = (r) =>
    r.desde === r.hasta
      ? formatearFechaCorta(r.desde)
      : `${formatearFechaCorta(r.desde)} al ${formatearFechaCorta(r.hasta)}`;

  return (
    <section className="validar">
      <h1>Validar un certificado</h1>
      <p className="texto-suave">
        Ingresá el código que figura al pie del certificado para comprobar que fue emitido por el CCIRR.
      </p>

      <form className="validar__form" onSubmit={buscar}>
        <label className="campo">
          <span className="campo__etiqueta">Código de validación</span>
          <input
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder="CCIRR-26-XXXXXX"
            autoCapitalize="characters"
          />
        </label>
        <button type="submit" className="boton">
          Validar
        </button>
      </form>

      {buscando && <p className="texto-suave">Buscando…</p>}
      {error && <p className="mensaje-error">{error}</p>}

      {resultado &&
        (resultado.valido ? (
          <div className="validar__resultado validar__resultado--ok">
            <p className="validar__titulo">Certificado válido</p>
            <dl>
              <dt>Otorgado a</dt>
              <dd>{resultado.nombre}</dd>
              <dt>Capacitación</dt>
              <dd>{resultado.capacitacion}</dd>
              {resultado.desde && (
                <>
                  <dt>Realizada</dt>
                  <dd>{periodo(resultado)}</dd>
                </>
              )}
              <dt>Emitido</dt>
              <dd>{formatearFechaCorta(resultado.emitidoAt.slice(0, 10))}</dd>
              <dt>Código</dt>
              <dd>{resultado.codigo}</dd>
            </dl>
          </div>
        ) : (
          <div className="validar__resultado validar__resultado--no">
            <p className="validar__titulo">No encontramos un certificado con ese código</p>
            <p>
              Revisá que esté bien escrito ({resultado.codigo}). Si el problema sigue, el certificado puede haber sido
              anulado: comunicate con el CCIRR.
            </p>
          </div>
        ))}
    </section>
  );
}

export default Validar;
