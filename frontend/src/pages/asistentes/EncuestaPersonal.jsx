import { useState } from 'react';
import { responderEncuesta } from '../../api/publico.api.js';
import { mensajeDeError } from '../../api/axios.js';
import { EXTREMOS_PUNTAJE } from '../../utils/encuesta.js';

const fechaHora = (iso) =>
  new Date(iso).toLocaleString('es-AR', {
    timeZone: 'America/Argentina/Buenos_Aires',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    hour: '2-digit',
    minute: '2-digit',
  });

const vacia = (valor) => valor === undefined || String(valor).trim() === '';

// Encuesta de satisfacción en "Mi inscripción": se responde una sola vez y las respuestas son anónimas
function EncuestaPersonal({ token, encuesta, habilitada, onRespondida }) {
  const [respuestas, setRespuestas] = useState({});
  const [faltan, setFaltan] = useState([]);
  const [error, setError] = useState('');
  const [enviando, setEnviando] = useState(false);

  const responder = (id, valor) => {
    setRespuestas((actual) => ({ ...actual, [id]: valor }));
    setFaltan((actual) => actual.filter((x) => x !== id));
  };

  const enviar = async (event) => {
    event.preventDefault();
    const sinResponder = encuesta.preguntas.filter((p) => p.obligatoria && vacia(respuestas[p.id])).map((p) => p.id);
    setFaltan(sinResponder);
    setError('');
    if (sinResponder.length) {
      document.getElementById(`pregunta-${sinResponder[0]}`)?.scrollIntoView({ block: 'center' });
      return;
    }
    setEnviando(true);
    setError('');
    try {
      const { certificado } = await responderEncuesta(token, respuestas);
      onRespondida(certificado);
    } catch (err) {
      setError(mensajeDeError(err, 'No se pudieron enviar las respuestas. Probá de nuevo.'));
    } finally {
      setEnviando(false);
    }
  };

  const aviso = encuesta.requerida ? ' Responderla es necesario para recibir tu certificado.' : '';

  return (
    <div className="mi__bloque" id="encuesta">
      <h2>Encuesta de satisfacción</h2>
      {encuesta.respondida ? (
        <p className="mensaje-ok">¡Gracias por responder la encuesta! Tu opinión nos ayuda a mejorar.</p>
      ) : !habilitada ? (
        <p className="texto-suave">La encuesta se habilita cuando se confirme tu pago.{aviso}</p>
      ) : !encuesta.disponible ? (
        <p className="texto-suave">
          {encuesta.activa && encuesta.desde
            ? `Vas a poder responderla desde el ${fechaHora(encuesta.desde)}, cuando empiece la última clase.`
            : 'Al terminar la capacitación vas a poder responder una breve encuesta.'}
          {aviso}
        </p>
      ) : (
        <form className="encuesta-personal" onSubmit={enviar} noValidate>
          <p className="texto-suave">
            Queremos saber qué te pareció. Las respuestas son anónimas y se envían una sola vez.{aviso}
          </p>
          {encuesta.preguntas.map((p, n) => (
            <fieldset
              key={p.id}
              id={`pregunta-${p.id}`}
              className={`encuesta-personal__pregunta${faltan.includes(p.id) ? ' encuesta-personal__pregunta--falta' : ''}`}
            >
              <legend>
                {n + 1}. {p.texto}
                {!p.obligatoria && <span className="texto-suave"> (opcional)</span>}
              </legend>
              <Respuesta pregunta={p} valor={respuestas[p.id]} onCambiar={(v) => responder(p.id, v)} />
              {faltan.includes(p.id) && <p className="encuesta-personal__falta">Respondé esta pregunta.</p>}
            </fieldset>
          ))}
          {/* El aviso de lo que falta se actualiza a medida que se responde */}
          {faltan.length > 0 && (
            <p className="mensaje-error" role="alert">
              {faltan.length === 1
                ? 'Falta responder una pregunta obligatoria.'
                : `Faltan responder ${faltan.length} preguntas obligatorias.`}
            </p>
          )}
          {error && (
            <p className="mensaje-error" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="boton" disabled={enviando}>
            {enviando ? 'Enviando…' : 'Enviar respuestas'}
          </button>
        </form>
      )}
    </div>
  );
}

function Respuesta({ pregunta: p, valor, onCambiar }) {
  const nombre = `respuesta-${p.id}`;
  if (p.tipo === 'texto') {
    return (
      <textarea
        className="encuesta-personal__texto"
        rows={4}
        maxLength={2000}
        value={valor || ''}
        onChange={(e) => onCambiar(e.target.value)}
        aria-label={p.texto}
      />
    );
  }
  if (p.tipo === 'puntaje') {
    return (
      <div className="encuesta-personal__escala">
        <div className="encuesta-personal__puntajes">
          {[1, 2, 3, 4, 5].map((v) => (
            <label key={v} className="encuesta-personal__puntaje">
              <input
                type="radio"
                name={nombre}
                checked={valor === v}
                onChange={() => onCambiar(v)}
                aria-label={EXTREMOS_PUNTAJE[v] ? `${v}, ${EXTREMOS_PUNTAJE[v].toLowerCase()}` : String(v)}
              />
              <span aria-hidden="true">{v}</span>
            </label>
          ))}
        </div>
        <div className="encuesta-personal__extremos texto-suave" aria-hidden="true">
          <span>{EXTREMOS_PUNTAJE[1]}</span>
          <span>{EXTREMOS_PUNTAJE[5]}</span>
        </div>
      </div>
    );
  }
  const opciones =
    p.tipo === 'sino'
      ? [
          { valor: 'si', texto: 'Sí' },
          { valor: 'no', texto: 'No' },
        ]
      : p.opciones.map((o) => ({ valor: o, texto: o }));
  return (
    <div className={`encuesta-personal__opciones${p.tipo === 'sino' ? ' encuesta-personal__opciones--fila' : ''}`}>
      {opciones.map((o) => (
        <label key={o.valor} className="casilla">
          <input type="radio" name={nombre} checked={valor === o.valor} onChange={() => onCambiar(o.valor)} />
          {o.texto}
        </label>
      ))}
    </div>
  );
}

export default EncuestaPersonal;
