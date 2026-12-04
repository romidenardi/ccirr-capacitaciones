import { useEffect, useState } from 'react';
import { useLocation, useParams } from 'react-router-dom';
import { getMiInscripcion, urlCertificado, urlMaterial } from '../../api/publico.api.js';
import EncuestaPersonal from './EncuestaPersonal.jsx';
import PedirLinks from './PedirLinks.jsx';
import { mensajeDeError } from '../../api/axios.js';
import {
  formatearCosto,
  formatearFecha,
  formatearHora,
  formatearModalidad,
  formatearTamano,
} from '../../utils/formato.js';
import './MiInscripcion.css';

// Página personal de cada persona inscripta: /mi-inscripcion/<token> (el link llega en los mails)
function MiInscripcion() {
  const { token } = useParams();
  const { hash } = useLocation();
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!token) return;
    getMiInscripcion(token)
      .then(setDatos)
      .catch((err) => setError(mensajeDeError(err)));
  }, [token]);

  // El mail de la encuesta trae #encuesta: al cargar, ir directo a esa parte
  const hayDatos = Boolean(datos);
  useEffect(() => {
    if (hayDatos && hash === '#encuesta') document.getElementById('encuesta')?.scrollIntoView();
  }, [hayDatos, hash]);

  // Al responder la encuesta: queda respondida y, si con eso ya cumple todo, puede llegar el certificado
  const alResponder = (certificado) =>
    setDatos((actual) => ({
      ...actual,
      encuesta: { ...actual.encuesta, respondida: true, disponible: false, preguntas: null },
      certificado: certificado || actual.certificado,
    }));

  if (!token) {
    return (
      <section className="mi">
        <h1>Mi inscripción</h1>
        <p>
          Para ver tu inscripción, el material y tu certificado, entrá desde el botón «Ver mi inscripción» de cualquiera
          de los mails que te enviamos.
        </p>
        <h2 className="mi__subtitulo">¿No encontrás el mail?</h2>
        <p>Escribí el mail con el que te inscribiste y te mandamos de nuevo el link de cada inscripción.</p>
        <PedirLinks />
      </section>
    );
  }
  if (error) {
    return (
      <section className="mi">
        <h1>Mi inscripción</h1>
        <p className="mensaje-error">{error}</p>
        <h2 className="mi__subtitulo">Pedí el link de nuevo</h2>
        <p>Escribí el mail con el que te inscribiste y te mandamos el link de cada inscripción.</p>
        <PedirLinks />
      </section>
    );
  }
  if (!datos) return <p className="texto-suave">Cargando…</p>;

  const { capacitacion, clases, materiales } = datos;

  return (
    <section className="mi">
      <p className="mi__saludo">Hola, {datos.nombre}</p>
      <h1>{capacitacion.nombre}</h1>
      {capacitacion.estado === 'cancelada' && (
        <p className="mensaje-aviso">Esta capacitación fue cancelada. Ante cualquier duda, comunicate con el CCIRR.</p>
      )}

      <Estado datos={datos} />

      <div className="mi__bloque">
        <h2>{clases.length === 1 ? 'Cuándo y dónde' : 'Clases'}</h2>
        <ol className="mi__clases">
          {clases.map((c, i) => (
            <li key={i}>
              <span className="mi__fecha">
                {clases.length > 1 && `Clase ${i + 1}: `}
                {formatearFecha(c.fecha)}
              </span>
              <span>
                {formatearHora(c.horaInicio)}
                {c.horaFin && ` a ${formatearHora(c.horaFin)}`} · {formatearModalidad(c.modalidad)}
                {c.lugar && c.modalidad !== 'virtual' && ` · ${c.lugar}`}
              </span>
              {c.tema && <span className="texto-suave">{c.tema}</span>}
              {c.linkVirtual && (
                <a href={c.linkVirtual} target="_blank" rel="noreferrer" className="boton boton--chico mi__link">
                  Entrar a la clase virtual
                </a>
              )}
            </li>
          ))}
        </ol>
        {capacitacion.disertantes && <p className="texto-suave">Disertante/s: {capacitacion.disertantes}</p>}
      </div>

      {(capacitacion.entregaMaterial || datos.hayMaterial) && (
        <div className="mi__bloque">
          <h2>Material</h2>
          {!datos.habilitada ? (
            <p className="texto-suave">El material se habilita cuando se confirme tu pago.</p>
          ) : materiales.length === 0 ? (
            <p className="texto-suave">Todavía no hay material. Te avisamos por mail cuando esté disponible.</p>
          ) : (
            <ul className="mi__materiales">
              {materiales.map((m) => (
                <li key={m.id}>
                  <span>
                    <strong>{m.titulo}</strong>
                    {m.tipo === 'archivo' && <span className="texto-suave"> · {formatearTamano(m.tamano)}</span>}
                  </span>
                  {m.tipo === 'link' ? (
                    <a href={m.url} target="_blank" rel="noreferrer" className="boton boton--secundario boton--chico">
                      Abrir
                    </a>
                  ) : (
                    <a href={urlMaterial(token, m.id)} className="boton boton--secundario boton--chico">
                      Descargar
                    </a>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {datos.encuesta && (
        <EncuestaPersonal
          token={token}
          encuesta={datos.encuesta}
          habilitada={datos.habilitada}
          onRespondida={alResponder}
        />
      )}

      {(capacitacion.entregaCertificado || datos.certificado) && (
        <div className="mi__bloque">
          <h2>Certificado</h2>
          {datos.certificado ? (
            <div className="mi__certificado">
              <a href={urlCertificado(token)} className="boton">
                Descargar mi certificado
              </a>
              <span className="texto-suave">Código de validación: {datos.certificado.codigo}</span>
            </div>
          ) : datos.encuesta?.requerida && !datos.encuesta.respondida ? (
            <p className="texto-suave">
              Para recibir tu certificado tenés que alcanzar la asistencia mínima y responder la encuesta. Cuando esté
              listo, lo vas a poder descargar acá y te avisamos por mail.
            </p>
          ) : (
            <p className="texto-suave">
              Cuando termine la capacitación, si alcanzaste la asistencia mínima, vas a poder descargar tu certificado
              acá. Te avisamos por mail.
            </p>
          )}
        </div>
      )}
    </section>
  );
}

// Estado de la inscripción y del pago
function Estado({ datos }) {
  const { estadoPago, monto, comprobanteRecibido, motivoRechazo, capacitacion, grupo } = datos;
  // En un grupo, el pago lo gestiona quien completó el formulario, por el total de todas las personas
  const pagaOtro = grupo && !grupo.soyResponsable;
  const importe = formatearCosto(grupo?.soyResponsable ? grupo.total : monto);
  const porGrupo = grupo?.soyResponsable ? ` (${grupo.cantidad} personas)` : '';
  const quien = grupo && (
    <p className="mi__parrafo texto-suave">
      {grupo.soyResponsable
        ? `Inscribiste a ${grupo.cantidad} personas en esta capacitación.`
        : `Te inscribió ${grupo.responsable}, junto con ${grupo.cantidad - 1} ${grupo.cantidad === 2 ? 'persona más' : 'personas más'}.`}
    </p>
  );

  if (estadoPago === 'no_corresponde' || estadoPago === 'confirmado') {
    return (
      <div className="mensaje-ok">
        <p className="mi__parrafo">
          Tu inscripción está confirmada
          {estadoPago === 'confirmado'
            ? pagaOtro
              ? ' y el pago también'
              : ` y tu pago de ${importe}${porGrupo} también`
            : ''}
          .
        </p>
        {quien}
      </div>
    );
  }
  if (pagaOtro) {
    return (
      <div className="mensaje-aviso">
        <p className="mi__parrafo">
          {estadoPago === 'rechazado'
            ? `Todavía no pudimos confirmar el pago de tu inscripción. Lo está resolviendo ${grupo.responsable}.`
            : `El pago de tu inscripción está pendiente. Lo gestiona ${grupo.responsable}.`}
        </p>
        {quien}
      </div>
    );
  }
  if (estadoPago === 'rechazado') {
    return (
      <div className="mensaje-error">
        <p className="mi__parrafo">
          No pudimos confirmar tu pago de {importe}
          {porGrupo}.{motivoRechazo && ` Motivo: ${motivoRechazo}.`}
        </p>
        <p className="mi__parrafo">Respondé el mail que te enviamos con un comprobante válido.</p>
        {capacitacion.instruccionesPago && <pre className="mi__instrucciones">{capacitacion.instruccionesPago}</pre>}
        {quien}
      </div>
    );
  }
  return (
    <div className="mensaje-aviso">
      <p className="mi__parrafo">
        {comprobanteRecibido
          ? `Recibimos tu comprobante por ${importe}${porGrupo}. Te avisamos cuando confirmemos el pago.`
          : `Tu pago de ${importe}${porGrupo} está pendiente. Para completar la inscripción, respondé el mail de confirmación con el comprobante.`}
      </p>
      {!comprobanteRecibido && capacitacion.instruccionesPago && (
        <pre className="mi__instrucciones">{capacitacion.instruccionesPago}</pre>
      )}
      {quien}
    </div>
  );
}

export default MiInscripcion;
