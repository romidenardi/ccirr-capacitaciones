import { useState } from 'react';
import { recuperarMiInscripcion } from '../../api/publico.api.js';
import { mensajeDeError } from '../../api/axios.js';

// Pedido de los links de "Mi inscripción" para quien perdió el mail: llegan al mail con el que se inscribió
function PedirLinks() {
  const [email, setEmail] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [enviado, setEnviado] = useState(false);
  const [error, setError] = useState('');

  const pedir = async (event) => {
    event.preventDefault();
    setError('');
    setEnviando(true);
    try {
      await recuperarMiInscripcion(email);
      setEnviado(true);
    } catch (err) {
      setError(mensajeDeError(err));
    } finally {
      setEnviando(false);
    }
  };

  if (enviado) {
    return (
      <div className="mensaje-ok" role="status">
        <p className="mi__parrafo">
          Si hay inscripciones con <strong>{email}</strong>, te enviamos el link de cada una. Revisá tu casilla y la
          carpeta de spam.
        </p>
        <p className="mi__parrafo">
          Si no te llega, comunicate con el CCIRR: puede que te hayas inscripto con otro mail.
        </p>
      </div>
    );
  }

  return (
    <form className="mi__pedir" onSubmit={pedir} noValidate>
      <label className="campo">
        <span className="campo__etiqueta">Mail con el que te inscribiste</span>
        <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
      </label>
      {error && (
        <p className="mensaje-error" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className="boton" disabled={!email || enviando}>
        {enviando ? 'Enviando…' : 'Recibir mis links'}
      </button>
    </form>
  );
}

export default PedirLinks;
