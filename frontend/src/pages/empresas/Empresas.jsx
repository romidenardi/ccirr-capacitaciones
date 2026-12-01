import { useState } from 'react';
import { pedirAccesoEmpresa } from '../../api/publico.api.js';
import { mensajeDeError } from '../../api/axios.js';
import './AccesoEmpresas.css';

// Pedido del link de acceso de una empresa: llega al mail de contacto que tiene cargado el CCIRR
function AccesoEmpresas() {
  const [email, setEmail] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [enviado, setEnviado] = useState(false);
  const [error, setError] = useState('');

  const pedir = async (event) => {
    event.preventDefault();
    setError('');
    setEnviando(true);
    try {
      await pedirAccesoEmpresa(email);
      setEnviado(true);
    } catch (err) {
      setError(mensajeDeError(err));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <section className="acceso-empresas">
      <h1>Acceso empresas</h1>
      <p>
        Las empresas pueden ver las capacitaciones del CCIRR en las que participa su equipo, su asistencia y descargar
        sus certificados.
      </p>

      {enviado ? (
        <div className="mensaje-ok" role="status">
          <p className="acceso-empresas__parrafo">
            Si <strong>{email}</strong> es el mail de contacto de una empresa registrada, te enviamos el link de acceso.
            Revisá tu casilla y la carpeta de spam.
          </p>
          <p className="acceso-empresas__parrafo">
            Si no te llega, comunicate con el CCIRR para verificar qué mail tiene cargado tu empresa.
          </p>
        </div>
      ) : (
        <form className="acceso-empresas__form" onSubmit={pedir} noValidate>
          <label className="campo">
            <span className="campo__etiqueta">Mail de contacto de la empresa</span>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" />
            <span className="campo__ayuda">
              El que la empresa le informó al CCIRR, por ejemplo el de Recursos Humanos.
            </span>
          </label>
          {error && (
            <p className="mensaje-error" role="alert">
              {error}
            </p>
          )}
          <button type="submit" className="boton" disabled={!email || enviando}>
            {enviando ? 'Enviando…' : 'Recibir el link de acceso'}
          </button>
        </form>
      )}
    </section>
  );
}

export default AccesoEmpresas;
