import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { getCapacitacionPublica, buscarEmpresaPorCuit, enviarInscripcion } from '../../api/publico.api.js';
import { mensajeDeError } from '../../api/axios.js';
import { cuitValido, soloDigitos } from '../../utils/cuit.js';
import {
  CANALES,
  MAXIMO_COMPROBANTE,
  MAXIMO_PERSONAS,
  TIPOS_COMPROBANTE,
  armarEnvio,
  esSocioEfectivo,
  montoAPagar,
  personaVacia,
  valoresIniciales,
} from '../../utils/inscripcionForm.js';
import { formatearCosto, formatearFecha, formatearHora, formatearModalidad } from '../../utils/formato.js';
import { RESTRICCIONES, etiqueta } from '../../utils/camposFormulario.js';
import './Inscripcion.css';

// Formulario público de inscripción: /inscripcion/<slug-de-la-capacitacion>
// Quien lo completa puede sumar más personas de su misma organización ("Agregar persona").
function Inscripcion() {
  const { slug } = useParams();

  const [capacitacion, setCapacitacion] = useState(null);
  const [errorCarga, setErrorCarga] = useState('');
  const [form, setForm] = useState(valoresIniciales);
  const [empresa, setEmpresa] = useState(null); // resultado de buscar el CUIT
  const [buscandoCuit, setBuscandoCuit] = useState(false);
  const [comprobante, setComprobante] = useState(null);
  const [errorArchivo, setErrorArchivo] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState('');
  const [resultado, setResultado] = useState(null);

  useEffect(() => {
    getCapacitacionPublica(slug)
      .then(setCapacitacion)
      .catch((err) => setErrorCarga(mensajeDeError(err)));
  }, [slug]);

  // Cuando el CUIT es válido, se busca la organización (medio segundo después de terminar de escribir)
  const cuitCompleto = cuitValido(form.cuit);
  useEffect(() => {
    if (!cuitCompleto) return undefined;
    const espera = setTimeout(() => {
      setBuscandoCuit(true);
      buscarEmpresaPorCuit(soloDigitos(form.cuit))
        .then(setEmpresa)
        .catch(() => setEmpresa({ encontrada: false }))
        .finally(() => setBuscandoCuit(false));
    }, 400);
    return () => clearTimeout(espera);
  }, [form.cuit, cuitCompleto]);

  // Campos que van una sola vez (organización, cierre)
  const cambiar = (event) => {
    const { name, type, value, checked } = event.target;
    setForm((actual) => ({ ...actual, [name]: type === 'checkbox' ? checked : value }));
    if (name === 'cuit') setEmpresa(null);
  };

  // Campos de cada persona
  const cambiarPersona = (indice, campo, valor) =>
    setForm((actual) => ({
      ...actual,
      personas: actual.personas.map((p, i) => (i === indice ? { ...p, [campo]: valor } : p)),
    }));
  const agregarPersona = () => setForm((actual) => ({ ...actual, personas: [...actual.personas, personaVacia()] }));
  const quitarPersona = (indice) =>
    setForm((actual) => ({ ...actual, personas: actual.personas.filter((_, i) => i !== indice) }));

  const elegirArchivo = (event) => {
    const archivo = event.target.files[0] || null;
    setErrorArchivo('');
    if (archivo && !TIPOS_COMPROBANTE.includes(archivo.type)) {
      setErrorArchivo('Tiene que ser un PDF o una imagen (JPG, PNG o WEBP).');
      event.target.value = '';
      return setComprobante(null);
    }
    if (archivo && archivo.size > MAXIMO_COMPROBANTE) {
      setErrorArchivo('El archivo supera los 5 MB. Probá con una foto o un PDF más liviano.');
      event.target.value = '';
      return setComprobante(null);
    }
    setComprobante(archivo);
  };

  const enviar = async (event) => {
    event.preventDefault();
    setError('');
    setEnviando(true);
    try {
      setResultado(await enviarInscripcion(slug, armarEnvio(form, { empresa, comprobante })));
      window.scrollTo({ top: 0 });
    } catch (err) {
      setError(mensajeDeError(err, 'No se pudo completar la inscripción. Revisá los datos.'));
    } finally {
      setEnviando(false);
    }
  };

  if (errorCarga) {
    return (
      <section className="inscripcion inscripcion--mensaje">
        <h1>Inscripción</h1>
        <p>{errorCarga}</p>
      </section>
    );
  }
  if (!capacitacion) return <p className="texto-suave">Cargando…</p>;

  if (resultado) return <Confirmacion resultado={resultado} />;

  const campos = capacitacion.campos;
  const ver = (campo) => campos[campo] !== 'no_pedir';
  const cantidad = form.personas.length;
  const grupal = cantidad > 1;
  // Organización que no se pide, u opcional y sin CUIT: no es socio (y el precio es el mismo para todos)
  const sinOrganizacion =
    campos.organizacion === 'no_pedir' || (campos.organizacion === 'opcional' && form.cuit.trim() === '');
  const socio = sinOrganizacion ? false : esSocioEfectivo(empresa, form.esSocio);
  // Falta completar la organización: obligatoria sin buscar todavía, u opcional con un CUIT a medio escribir
  const organizacionPendiente = !sinOrganizacion && !empresa;
  const monto = socio === null ? null : montoAPagar(capacitacion, socio);
  const bloqueadaPorSocio = capacitacion.exclusivoSocios && socio === false;
  const pideComprobante = Boolean(monto);
  const faltaComprobante = pideComprobante && capacitacion.pagoObligatorio && !comprobante;

  return (
    <div className="inscripcion">
      <Resumen capacitacion={capacitacion} />

      <section className="inscripcion__formulario">
        <h2>Inscripción</h2>

        {capacitacion.cupoCompleto ? (
          <p className="mensaje-aviso">El cupo de esta capacitación está completo.</p>
        ) : (
          <form onSubmit={enviar} noValidate>
            <DatosPersona
              titulo="Tus datos"
              persona={form.personas[0]}
              campos={campos}
              onCambio={(campo, valor) => cambiarPersona(0, campo, valor)}
            />

            {ver('organizacion') && (
              <fieldset className="inscripcion__grupo">
                <legend>Tu organización</legend>
                <Campo
                  etiqueta={etiqueta('CUIT de la organización', campos.organizacion)}
                  ayuda="Si te inscribís a título personal, poné tu CUIT o CUIL."
                  ancho
                >
                  <input
                    name="cuit"
                    value={form.cuit}
                    onChange={cambiar}
                    inputMode="numeric"
                    placeholder="30-12345678-9"
                  />
                </Campo>

                {form.cuit && soloDigitos(form.cuit).length >= 11 && !cuitCompleto && (
                  <p className="mensaje-error inscripcion__ancho">El CUIT no es válido. Revisá los números.</p>
                )}
                {buscandoCuit && <p className="texto-suave inscripcion__ancho">Buscando…</p>}

                {empresa?.encontrada && (
                  <p className="inscripcion__organizacion inscripcion__ancho">
                    <strong>{empresa.nombre}</strong>
                    {empresa.esSocia && <span className="estado estado--publicada">Socia del CCIRR</span>}
                  </p>
                )}

                {empresa && !empresa.encontrada && (
                  <>
                    <Campo etiqueta="Nombre de la organización" ancho>
                      <input name="organizacion" value={form.organizacion} onChange={cambiar} />
                    </Campo>
                    <div className="campo inscripcion__ancho" role="radiogroup" aria-labelledby="pregunta-socio">
                      <span className="campo__etiqueta" id="pregunta-socio">
                        ¿Es socia del CCIRR?
                      </span>
                      <div className="inscripcion__opciones">
                        <label className="casilla">
                          <input
                            type="radio"
                            name="esSocio"
                            value="si"
                            checked={form.esSocio === 'si'}
                            onChange={cambiar}
                          />
                          Sí
                        </label>
                        <label className="casilla">
                          <input
                            type="radio"
                            name="esSocio"
                            value="no"
                            checked={form.esSocio === 'no'}
                            onChange={cambiar}
                          />
                          No
                        </label>
                      </div>
                    </div>
                  </>
                )}
              </fieldset>
            )}

            {form.personas.slice(1).map((persona, i) => (
              <DatosPersona
                key={persona._clave}
                titulo={`Persona ${i + 2}`}
                persona={persona}
                campos={campos}
                onCambio={(campo, valor) => cambiarPersona(i + 1, campo, valor)}
                onQuitar={() => quitarPersona(i + 1)}
              />
            ))}

            <div className="inscripcion__agregar">
              {cantidad < MAXIMO_PERSONAS ? (
                <>
                  <button type="button" className="boton boton--secundario" onClick={agregarPersona}>
                    Agregar persona
                  </button>
                  <span className="campo__ayuda">
                    {ver('organizacion')
                      ? 'Para inscribir a más personas de tu misma organización.'
                      : 'Para inscribir a más personas en el mismo formulario.'}
                  </span>
                </>
              ) : (
                <p className="campo__ayuda">
                  Llegaste al máximo de {MAXIMO_PERSONAS} personas por formulario. Para inscribir a más, completá otro.
                </p>
              )}
            </div>

            {bloqueadaPorSocio ? (
              <p className="mensaje-aviso">
                Esta capacitación es exclusiva para socios del CCIRR. Si querés asociar a tu organización, comunicate
                con el Centro.
              </p>
            ) : (
              <>
                {pideComprobante && (
                  <fieldset className="inscripcion__grupo">
                    <legend>Pago</legend>
                    <p className="inscripcion__monto inscripcion__ancho">
                      {grupal ? (
                        <>
                          {formatearCosto(monto)} por persona{socio ? ' (precio para socios)' : ''}. Total por{' '}
                          {cantidad} personas: <strong>{formatearCosto(monto * cantidad)}</strong>.
                        </>
                      ) : (
                        <>
                          Te corresponde pagar <strong>{formatearCosto(monto)}</strong>
                          {socio ? ' (precio para socios).' : '.'}
                        </>
                      )}
                    </p>
                    {capacitacion.instruccionesPago && (
                      <pre className="inscripcion__instrucciones inscripcion__ancho">
                        {capacitacion.instruccionesPago}
                      </pre>
                    )}
                    <Campo
                      etiqueta={capacitacion.pagoObligatorio ? 'Comprobante de pago' : 'Comprobante de pago (opcional)'}
                      ayuda={[
                        'PDF o imagen, hasta 5 MB.',
                        grupal ? 'Un solo comprobante por el total del grupo.' : '',
                        capacitacion.pagoObligatorio
                          ? ''
                          : 'Si todavía no pagaste, podés inscribirte igual y enviarlo después.',
                      ]
                        .filter(Boolean)
                        .join(' ')}
                      ancho
                    >
                      <input type="file" accept=".pdf,image/jpeg,image/png,image/webp" onChange={elegirArchivo} />
                    </Campo>
                    {errorArchivo && <p className="mensaje-error inscripcion__ancho">{errorArchivo}</p>}
                  </fieldset>
                )}

                <fieldset className="inscripcion__grupo">
                  <legend>Para terminar</legend>
                  {ver('comoSeEntero') && (
                    <Campo etiqueta={etiqueta('¿Cómo te enteraste de esta capacitación?', campos.comoSeEntero)} ancho>
                      <select name="comoSeEntero" value={form.comoSeEntero} onChange={cambiar}>
                        <option value="">Elegí una opción</option>
                        {CANALES.map((c) => (
                          <option key={c.valor} value={c.valor}>
                            {c.texto}
                          </option>
                        ))}
                      </select>
                    </Campo>
                  )}

                  {/* Campo trampa: invisible para las personas. Si llega completo, es un robot. */}
                  <div className="inscripcion__trampa" aria-hidden="true">
                    <label>
                      Sitio web
                      <input
                        name="sitioWeb"
                        value={form.sitioWeb}
                        onChange={cambiar}
                        tabIndex={-1}
                        autoComplete="off"
                      />
                    </label>
                  </div>

                  <label className="casilla inscripcion__ancho inscripcion__consentimiento">
                    <input type="checkbox" name="consentimiento" checked={form.consentimiento} onChange={cambiar} />
                    <span>
                      Acepto que el Centro Comercial e Industrial de Rafaela y la Región use mis datos personales para
                      gestionar esta inscripción, enviarme información sobre la capacitación y emitir el certificado, y
                      que comparta con la organización que indiqué mi asistencia y mi certificado. Puedo pedir que se
                      corrijan o eliminen comunicándome con el Centro.
                      {grupal &&
                        ' Declaro que las demás personas que inscribo están informadas y aceptan estas mismas condiciones.'}
                    </span>
                  </label>
                </fieldset>

                {error && (
                  <p className="mensaje-error" role="alert">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  className="boton inscripcion__enviar"
                  disabled={enviando || !form.consentimiento || faltaComprobante || organizacionPendiente}
                >
                  {enviando ? 'Enviando…' : grupal ? `Inscribir a ${cantidad} personas` : 'Inscribirme'}
                </button>
                {organizacionPendiente && <p className="campo__ayuda">Completá el CUIT para continuar.</p>}
                {!organizacionPendiente && faltaComprobante && (
                  <p className="campo__ayuda">Adjuntá el comprobante de pago para continuar.</p>
                )}
              </>
            )}
          </form>
        )}
      </section>
    </div>
  );
}

// Datos de una persona: los mismos campos para quien completa el formulario y para las personas agregadas
function DatosPersona({ titulo, persona, campos, onCambio, onQuitar }) {
  const ver = (campo) => campos[campo] !== 'no_pedir';
  const cambiar = (event) => onCambio(event.target.name, event.target.value);
  const propia = !onQuitar;

  return (
    <fieldset className={`inscripcion__grupo${propia ? '' : ' inscripcion__grupo--persona'}`}>
      <legend>
        {titulo}
        {onQuitar && (
          <button type="button" className="inscripcion__quitar" onClick={onQuitar}>
            Quitar
          </button>
        )}
      </legend>
      <Campo etiqueta="Nombre">
        <input name="nombre" value={persona.nombre} onChange={cambiar} autoComplete={propia ? 'given-name' : 'off'} />
      </Campo>
      <Campo etiqueta="Apellido">
        <input
          name="apellido"
          value={persona.apellido}
          onChange={cambiar}
          autoComplete={propia ? 'family-name' : 'off'}
        />
      </Campo>
      <Campo etiqueta="Mail" ayuda={propia ? undefined : 'Cada persona necesita su propio mail.'}>
        <input
          type="email"
          name="email"
          value={persona.email}
          onChange={cambiar}
          autoComplete={propia ? 'email' : 'off'}
        />
      </Campo>
      {ver('telefono') && (
        <Campo etiqueta={etiqueta('Teléfono', campos.telefono)}>
          <input
            type="tel"
            name="telefono"
            value={persona.telefono}
            onChange={cambiar}
            autoComplete={propia ? 'tel' : 'off'}
          />
        </Campo>
      )}
      {ver('dni') && (
        <Campo etiqueta={etiqueta('DNI', campos.dni)}>
          <input name="dni" value={persona.dni} onChange={cambiar} inputMode="numeric" placeholder="Solo números" />
        </Campo>
      )}
      {ver('cuil') && (
        <Campo etiqueta={etiqueta('CUIL', campos.cuil)}>
          <input name="cuil" value={persona.cuil} onChange={cambiar} inputMode="numeric" placeholder="20-12345678-9" />
        </Campo>
      )}
      {ver('fechaNacimiento') && (
        <Campo etiqueta={etiqueta('Fecha de nacimiento', campos.fechaNacimiento)}>
          <input type="date" name="fechaNacimiento" value={persona.fechaNacimiento} onChange={cambiar} />
        </Campo>
      )}
      {ver('cargo') && (
        <Campo etiqueta={etiqueta(propia ? 'Tu cargo' : 'Cargo', campos.cargo)} ancho>
          <input
            name="cargo"
            value={persona.cargo}
            onChange={cambiar}
            autoComplete={propia ? 'organization-title' : 'off'}
          />
        </Campo>
      )}
      {ver('restriccionAlimentaria') && (
        <div className="campo inscripcion__ancho" role="radiogroup" aria-labelledby={`restriccion-${persona._clave}`}>
          <span className="campo__etiqueta" id={`restriccion-${persona._clave}`}>
            {etiqueta(
              propia
                ? '¿Tenés alguna restricción alimentaria que debamos considerar?'
                : '¿Tiene alguna restricción alimentaria que debamos considerar?',
              campos.restriccionAlimentaria,
            )}
          </span>
          <div className="inscripcion__opciones inscripcion__opciones--varias">
            {RESTRICCIONES.map((r) => (
              <label key={r.valor} className="casilla">
                <input
                  type="radio"
                  name={`restriccion-${persona._clave}`}
                  value={r.valor}
                  checked={persona.restriccionAlimentaria === r.valor}
                  onChange={() => onCambio('restriccionAlimentaria', r.valor)}
                />
                {r.texto}
              </label>
            ))}
          </div>
          {persona.restriccionAlimentaria === 'otra' && (
            <input
              name="restriccionOtra"
              value={persona.restriccionOtra}
              onChange={cambiar}
              maxLength={200}
              placeholder="¿Cuál?"
              aria-label="Cuál es la restricción alimentaria"
            />
          )}
        </div>
      )}
    </fieldset>
  );
}

function Campo({ etiqueta, ayuda, ancho, children }) {
  return (
    <label className={`campo${ancho ? ' inscripcion__ancho' : ''}`}>
      <span className="campo__etiqueta">{etiqueta}</span>
      {children}
      {ayuda && <span className="campo__ayuda">{ayuda}</span>}
    </label>
  );
}

// Datos de la capacitación: lo primero que ve la persona
function Resumen({ capacitacion }) {
  const { clases } = capacitacion;
  const costos = [];
  if (capacitacion.exclusivoSocios) {
    costos.push(`Exclusiva para socios: ${formatearCosto(capacitacion.costoSocios)}`);
  } else if (Number(capacitacion.costoSocios || 0) === Number(capacitacion.costoNoSocios || 0)) {
    costos.push(formatearCosto(capacitacion.costoSocios));
  } else {
    costos.push(`Socios: ${formatearCosto(capacitacion.costoSocios)}`);
    costos.push(`No socios: ${formatearCosto(capacitacion.costoNoSocios)}`);
  }

  return (
    <aside className="inscripcion__resumen">
      <h1>{capacitacion.nombre}</h1>

      <h2 className="inscripcion__subtitulo">{clases.length === 1 ? 'Cuándo y dónde' : `${clases.length} clases`}</h2>
      <ol className="inscripcion__clases">
        {clases.map((k, i) => (
          <li key={i}>
            <span className="inscripcion__clase-fecha">{formatearFecha(k.fecha)}</span>
            <span>
              {formatearHora(k.horaInicio)}
              {k.horaFin && ` a ${formatearHora(k.horaFin)}`} · {formatearModalidad(k.modalidad)}
              {k.lugar && ` · ${k.lugar}`}
            </span>
            {k.tema && <span className="texto-suave">{k.tema}</span>}
          </li>
        ))}
      </ol>

      {capacitacion.disertantes && (
        <>
          <h2 className="inscripcion__subtitulo">Disertante/s</h2>
          <p className="inscripcion__texto">{capacitacion.disertantes}</p>
        </>
      )}

      {capacitacion.temario && (
        <>
          <h2 className="inscripcion__subtitulo">Temario</h2>
          <p className="inscripcion__texto">{capacitacion.temario}</p>
        </>
      )}

      <h2 className="inscripcion__subtitulo">Costo</h2>
      {costos.map((c) => (
        <p key={c} className="inscripcion__costo">
          {c}
        </p>
      ))}

      {(capacitacion.entregaCertificado || capacitacion.entregaMaterial) && (
        <p className="texto-suave inscripcion__entregas">
          {[
            capacitacion.entregaMaterial && 'Incluye material',
            capacitacion.entregaCertificado && 'Entrega certificado',
          ]
            .filter(Boolean)
            .join('. ')}
          .
        </p>
      )}
    </aside>
  );
}

function Confirmacion({ resultado }) {
  const { capacitacion, monto, total, estadoPago, comprobanteRecibido, personas } = resultado;
  const grupal = personas.length > 1;
  const importe = formatearCosto(grupal ? total : monto);
  let pago = null;
  if (estadoPago === 'pendiente' && comprobanteRecibido) {
    pago = `Recibimos tu comprobante por ${importe}. Te avisamos cuando confirmemos el pago.`;
  } else if (estadoPago === 'pendiente') {
    pago = `Tu pago de ${importe} está pendiente. Para completar la inscripción, enviá el comprobante.`;
  }

  return (
    <section className="inscripcion inscripcion--mensaje">
      <h1>¡Listo, {resultado.nombre}!</h1>
      {grupal ? (
        <>
          <p className="mensaje-ok">
            Inscribiste a {personas.length} personas en <strong>{capacitacion.nombre}</strong>.
          </p>
          <ul className="inscripcion__inscriptas">
            {personas.map((p) => (
              <li key={p.email}>
                {p.nombre} {p.apellido} <span className="texto-suave">· {p.email}</span>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="mensaje-ok">
          Quedaste inscripto/a en <strong>{capacitacion.nombre}</strong>.
        </p>
      )}
      {pago && <p>{pago}</p>}
      {pago && estadoPago === 'pendiente' && !comprobanteRecibido && capacitacion.instruccionesPago && (
        <pre className="inscripcion__instrucciones">{capacitacion.instruccionesPago}</pre>
      )}
      <p className="texto-suave">
        {grupal ? (
          'Cada persona recibe un mail con los detalles y su acceso personal. Si no lo ven, que revisen la carpeta de spam.'
        ) : (
          <>
            Te enviamos un mail a <strong>{resultado.email}</strong> con los detalles. Si no lo ves, revisá la carpeta
            de spam.
          </>
        )}
      </p>
    </section>
  );
}

export default Inscripcion;
