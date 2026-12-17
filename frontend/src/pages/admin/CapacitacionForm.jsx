import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  createCapacitacion,
  deleteCapacitacion,
  getCapacitacion,
  updateCapacitacion,
} from '../../api/capacitaciones.api.js';
import { mensajeDeError } from '../../api/axios.js';
import {
  aEnvio,
  aFormulario,
  alternar,
  clasesRequeridas,
  configCertificado,
  MODELOS_CERTIFICADO,
  linkInscripcion,
  tieneCosto,
  valoresIniciales,
} from '../../utils/capacitacionForm.js';
import ClasesEditor from '../../components/capacitaciones/ClasesEditor.jsx';
import Pestanas from '../../components/capacitaciones/Pestanas.jsx';
import { CAMPOS, MODOS, requiereOrganizacion } from '../../utils/camposFormulario.js';
import { getFirmantes, getLogos, getVistaPrevia } from '../../api/certificados.api.js';
import { getUsuarios } from '../../api/usuarios.api.js';
import { abrirEnPestana } from '../../utils/archivosNavegador.js';
import './CapacitacionForm.css';

// Alta (/admin/capacitaciones/nueva) y edición (/admin/capacitaciones/:id) de una capacitación
function CapacitacionForm() {
  const { id } = useParams();
  const esNueva = !id;
  const navigate = useNavigate();
  const location = useLocation();

  const [form, setForm] = useState(valoresIniciales);
  const [capacitacion, setCapacitacion] = useState(null);
  const [cargando, setCargando] = useState(!esNueva);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState('');
  const [aviso, setAviso] = useState('');
  const recienCreada = Boolean(location.state?.creada);

  useEffect(() => {
    if (esNueva) return;
    getCapacitacion(id)
      .then((c) => {
        setCapacitacion(c);
        setForm(aFormulario(c));
        if (recienCreada) setAviso('Capacitación creada. Ya podés copiar el link de inscripción.');
      })
      .catch((err) => setError(mensajeDeError(err)))
      .finally(() => setCargando(false));
  }, [id, esNueva, recienCreada]);

  // Un solo manejador para todos los campos: usa el "name" del campo y, si es casilla, su tilde
  const cambiar = (event) => {
    const { name, type, value, checked } = event.target;
    setForm((actual) => ({ ...actual, [name]: type === 'checkbox' ? checked : value }));
    setAviso('');
  };

  // Firmantes y logos disponibles para el certificado
  const [firmantes, setFirmantes] = useState([]);
  const [logos, setLogos] = useState([]);
  useEffect(() => {
    Promise.all([getFirmantes(), getLogos()])
      .then(([f, l]) => {
        setFirmantes(f);
        setLogos(l);
      })
      .catch(() => {});
  }, []);

  // Usuarios con rol docente que se pueden asignar (los desactivados solo si ya estaban asignados)
  const [usuariosDocentes, setUsuariosDocentes] = useState([]);
  useEffect(() => {
    getUsuarios()
      .then((lista) => setUsuariosDocentes(lista.filter((u) => u.rol === 'docente')))
      .catch(() => {});
  }, []);
  const docentesVisibles = usuariosDocentes.filter((u) => u.activo || form.docentes.includes(u.id));
  const alternarDocente = (usuarioId) => {
    setForm((actual) => ({
      ...actual,
      docentes: actual.docentes.includes(usuarioId)
        ? actual.docentes.filter((x) => x !== usuarioId)
        : [...actual.docentes, usuarioId],
    }));
    setAviso('');
  };

  const certificado = configCertificado(form.certificadoConfig, firmantes);
  const cambiarModelo = (modelo) => {
    setForm((actual) => ({
      ...actual,
      certificadoConfig: { ...configCertificado(actual.certificadoConfig, firmantes), modelo },
    }));
    setAviso('');
  };
  const modeloElegido = MODELOS_CERTIFICADO.find((m) => m.valor === certificado.modelo) || MODELOS_CERTIFICADO[0];
  const cambiarCertificado = (tipo, id, todos) => {
    setForm((actual) => {
      const config = configCertificado(actual.certificadoConfig, firmantes);
      return { ...actual, certificadoConfig: { ...config, [tipo]: alternar(config[tipo], id, todos) } };
    });
    setAviso('');
  };

  const verVistaPrevia = () => abrirEnPestana(() => getVistaPrevia(id)).catch((err) => setError(mensajeDeError(err)));

  const cambiarCampoFormulario = (campo, modo) => {
    setForm((actual) => ({ ...actual, camposFormulario: { ...actual.camposFormulario, [campo]: modo } }));
    setAviso('');
  };

  const cambiarClases = (clases) => {
    setForm((actual) => ({ ...actual, clases }));
    setAviso('');
  };

  const guardar = async (event) => {
    event.preventDefault();
    setError('');
    setAviso('');
    setGuardando(true);
    try {
      if (esNueva) {
        const creada = await createCapacitacion(aEnvio({ ...form, certificadoConfig: certificado }));
        navigate(`/admin/capacitaciones/${creada.id}`, { replace: true, state: { creada: true } });
      } else {
        const actualizada = await updateCapacitacion(id, aEnvio({ ...form, certificadoConfig: certificado }));
        setCapacitacion(actualizada);
        setForm(aFormulario(actualizada));
        setAviso('Cambios guardados.');
      }
    } catch (err) {
      setError(mensajeDeError(err, 'No se pudo guardar. Revisá los datos.'));
    } finally {
      setGuardando(false);
    }
  };

  const eliminar = async () => {
    if (!window.confirm(`¿Eliminar "${capacitacion.nombre}"? Esta acción no se puede deshacer.`)) return;
    setError('');
    try {
      await deleteCapacitacion(id);
      navigate('/admin/capacitaciones', { replace: true });
    } catch (err) {
      setError(mensajeDeError(err));
    }
  };

  const copiarLink = async () => {
    try {
      await navigator.clipboard.writeText(linkInscripcion(capacitacion.slug));
      setAviso('Link copiado.');
    } catch {
      setAviso('No se pudo copiar: seleccioná el link y copialo a mano.');
    }
  };

  if (cargando) return <p className="texto-suave">Cargando…</p>;
  if (!esNueva && !capacitacion) return <p className="mensaje-error">{error}</p>;

  return (
    <section className="cap-form">
      <p>
        <Link to="/admin/capacitaciones">Volver a capacitaciones</Link>
      </p>
      <h1>{esNueva ? 'Nueva capacitación' : capacitacion.nombre}</h1>
      {!esNueva && <Pestanas id={id} />}

      {!esNueva && (
        <div className="cap-form__link">
          <span className="campo__etiqueta">Link de inscripción</span>
          <code>{linkInscripcion(capacitacion.slug)}</code>
          <button type="button" className="boton boton--secundario" onClick={copiarLink}>
            Copiar link
          </button>
        </div>
      )}

      <form onSubmit={guardar} noValidate>
        <fieldset className="cap-form__seccion">
          <legend>Datos generales</legend>

          <label className="campo cap-form__ancho">
            <span className="campo__etiqueta">Nombre</span>
            <input name="nombre" value={form.nombre} onChange={cambiar} required maxLength={200} />
          </label>

          <label className="campo">
            <span className="campo__etiqueta">Cupo (opcional)</span>
            <input type="number" name="cupo" min="1" step="1" value={form.cupo} onChange={cambiar} />
            <span className="campo__ayuda">Vacío = sin límite de inscriptos.</span>
          </label>
        </fieldset>

        <fieldset className="cap-form__seccion">
          <legend>Clases</legend>
          <ClasesEditor clases={form.clases} onChange={cambiarClases} />
        </fieldset>

        <fieldset className="cap-form__seccion">
          <legend>Contenido</legend>

          <label className="campo cap-form__ancho">
            <span className="campo__etiqueta">Temario</span>
            <textarea name="temario" rows={5} value={form.temario} onChange={cambiar} />
          </label>

          <label className="campo cap-form__ancho">
            <span className="campo__etiqueta">Disertante/s</span>
            <textarea name="disertantes" rows={2} value={form.disertantes} onChange={cambiar} />
          </label>

          <div className="cap-form__ancho">
            <span className="campo__etiqueta">Docentes con acceso</span>
            {docentesVisibles.length === 0 ? (
              <p className="campo__ayuda">
                No hay usuarios con rol docente. Para que alguien cargue el material y marque la asistencia, creale un
                usuario docente en <Link to="/admin/usuarios">Usuarios</Link>.
              </p>
            ) : (
              <>
                <div className="cap-form__opciones">
                  {docentesVisibles.map((u) => (
                    <label key={u.id} className="casilla">
                      <input
                        type="checkbox"
                        checked={form.docentes.includes(u.id)}
                        onChange={() => alternarDocente(u.id)}
                      />
                      {u.nombre} <span className="texto-suave">({u.activo ? u.email : 'desactivado'})</span>
                    </label>
                  ))}
                </div>
                <p className="campo__ayuda">
                  Pueden cargar el material y marcar la asistencia de esta capacitación. Ven nombre y organización de
                  cada persona inscripta, sin datos de contacto ni pagos.
                </p>
              </>
            )}
          </div>
        </fieldset>

        <fieldset className="cap-form__seccion">
          <legend>Participación y costos</legend>

          <label className="casilla cap-form__ancho">
            <input type="checkbox" name="exclusivoSocios" checked={form.exclusivoSocios} onChange={cambiar} />
            Exclusiva para socios
          </label>

          <label className="campo">
            <span className="campo__etiqueta">Costo para socios</span>
            <input type="number" name="costoSocios" min="0" step="1" value={form.costoSocios} onChange={cambiar} />
          </label>

          {!form.exclusivoSocios && (
            <label className="campo">
              <span className="campo__etiqueta">Costo para no socios</span>
              <input
                type="number"
                name="costoNoSocios"
                min="0"
                step="1"
                value={form.costoNoSocios}
                onChange={cambiar}
              />
            </label>
          )}

          <p className="campo__ayuda cap-form__ancho">Dejá el costo vacío si es sin costo. Los montos son en pesos.</p>

          {tieneCosto(form) && (
            <>
              <label className="campo cap-form__ancho">
                <span className="campo__etiqueta">Datos para el pago</span>
                <textarea
                  name="instruccionesPago"
                  rows={4}
                  value={form.instruccionesPago}
                  onChange={cambiar}
                  placeholder={'Alias: …\nCBU: …\nTitular: …'}
                />
                <span className="campo__ayuda">
                  Se muestran en el formulario de inscripción a quienes tienen que pagar.
                </span>
              </label>
              <label className="casilla cap-form__ancho">
                <input type="checkbox" name="pagoObligatorio" checked={form.pagoObligatorio} onChange={cambiar} />
                Exigir el comprobante de pago al inscribirse
              </label>
              <p className="campo__ayuda cap-form__ancho">
                {form.pagoObligatorio
                  ? 'Quien tenga que pagar no va a poder inscribirse sin adjuntar el comprobante.'
                  : 'El comprobante es opcional: quien no lo adjunte queda con el pago pendiente.'}
              </p>
            </>
          )}
        </fieldset>

        <fieldset className="cap-form__seccion">
          <legend>Formulario de inscripción</legend>
          <p className="campo__ayuda cap-form__ancho">
            Nombre, apellido y mail se piden siempre. Elegí qué más pide el formulario y qué es obligatorio.
          </p>
          <div className="cap-form__ancho campos-form">
            {CAMPOS.map(({ campo, texto }) => {
              const forzada = campo === 'organizacion' && requiereOrganizacion(form);
              return (
                <div key={campo} className="campos-form__fila">
                  <label htmlFor={`campo-${campo}`} className="campos-form__nombre">
                    {texto}
                    {forzada && <span className="campo__ayuda">Obligatoria: el precio depende de si es socia.</span>}
                  </label>
                  <select
                    id={`campo-${campo}`}
                    value={forzada ? 'obligatorio' : form.camposFormulario[campo]}
                    onChange={(e) => cambiarCampoFormulario(campo, e.target.value)}
                    disabled={forzada}
                  >
                    {MODOS.map((m) => (
                      <option key={m.valor} value={m.valor}>
                        {m.texto}
                      </option>
                    ))}
                  </select>
                </div>
              );
            })}
          </div>
        </fieldset>

        <fieldset className="cap-form__seccion">
          <legend>Entregas</legend>
          <label className="casilla cap-form__ancho">
            <input type="checkbox" name="entregaMaterial" checked={form.entregaMaterial} onChange={cambiar} />
            Entrega material
          </label>
          <label className="casilla cap-form__ancho">
            <input type="checkbox" name="entregaCertificado" checked={form.entregaCertificado} onChange={cambiar} />
            Entrega certificado
          </label>
          {form.entregaCertificado && (
            <label className="campo">
              <span className="campo__etiqueta">Asistencia mínima para el certificado (%)</span>
              <input
                type="number"
                name="asistenciaMinima"
                min="1"
                max="100"
                step="1"
                value={form.asistenciaMinima}
                onChange={cambiar}
              />
              <span className="campo__ayuda">
                {form.asistenciaMinima
                  ? `Con ${form.clases.length} ${form.clases.length === 1 ? 'clase' : 'clases'}, tiene que asistir al menos a ${clasesRequeridas(form.clases.length, form.asistenciaMinima)}.`
                  : 'Vacío = tiene que asistir a todas las clases.'}
              </span>
            </label>
          )}
          <label className="casilla cap-form__ancho">
            <input type="checkbox" name="encuesta" checked={form.encuesta} onChange={cambiar} />
            Encuesta de satisfacción
          </label>
          {form.encuesta && form.entregaCertificado && (
            <label className="casilla cap-form__ancho cap-form__subopcion">
              <input type="checkbox" name="encuestaObligatoria" checked={form.encuestaObligatoria} onChange={cambiar} />
              Responderla es obligatoria para recibir el certificado
            </label>
          )}
          {form.encuesta && (
            <p className="campo__ayuda cap-form__ancho">
              {id ? (
                <>
                  Las preguntas se arman en la pestaña <Link to={`/admin/capacitaciones/${id}/encuesta`}>Encuesta</Link>
                  .
                </>
              ) : (
                'Las preguntas se arman en la pestaña Encuesta, después de guardar la capacitación.'
              )}
            </p>
          )}
        </fieldset>

        {form.entregaCertificado && (
          <fieldset className="cap-form__seccion">
            <legend>Certificado</legend>
            <div className="cap-form__ancho">
              <span className="campo__etiqueta">Modelo</span>
              <div className="cap-form__opciones">
                {MODELOS_CERTIFICADO.map((m) => (
                  <label key={m.valor} className="casilla">
                    <input
                      type="radio"
                      name="modeloCertificado"
                      checked={certificado.modelo === m.valor}
                      onChange={() => cambiarModelo(m.valor)}
                    />
                    {m.texto}
                  </label>
                ))}
              </div>
              <p className="campo__ayuda">{modeloElegido.ayuda}</p>
            </div>
            <div className="cap-form__ancho">
              <span className="campo__etiqueta">Firmantes</span>
              {firmantes.length === 0 ? (
                <p className="campo__ayuda">
                  No hay firmantes cargados. Agregalos en <Link to="/admin/certificados">Certificados</Link>.
                </p>
              ) : (
                <div className="cap-form__opciones">
                  {firmantes.map((f) => (
                    <label key={f.id} className="casilla">
                      <input
                        type="checkbox"
                        checked={certificado.firmantes.includes(f.id)}
                        onChange={() => cambiarCertificado('firmantes', f.id, firmantes)}
                      />
                      {f.nombre} <span className="texto-suave">({f.cargo})</span>
                    </label>
                  ))}
                </div>
              )}
            </div>
            {logos.length > 0 && certificado.modelo === 'general' && (
              <div className="cap-form__ancho">
                <span className="campo__etiqueta">Logos adicionales</span>
                <div className="cap-form__opciones">
                  {logos.map((l) => (
                    <label key={l.id} className="casilla">
                      <input
                        type="checkbox"
                        checked={certificado.logos.includes(l.id)}
                        onChange={() => cambiarCertificado('logos', l.id, logos)}
                      />
                      {l.nombre}
                    </label>
                  ))}
                </div>
              </div>
            )}
            {!esNueva && <p className="campo__ayuda cap-form__ancho">La vista previa muestra lo último guardado.</p>}
            {!esNueva && (
              <div className="cap-form__ancho">
                <button type="button" className="boton boton--secundario boton--chico" onClick={verVistaPrevia}>
                  Ver vista previa del certificado
                </button>
              </div>
            )}
          </fieldset>
        )}

        <fieldset className="cap-form__seccion">
          <legend>Estado</legend>
          <label className="campo">
            <span className="campo__etiqueta">Estado</span>
            <select name="estado" value={form.estado} onChange={cambiar}>
              <option value="borrador">Borrador</option>
              <option value="publicada">Publicada</option>
              <option value="finalizada">Finalizada</option>
              <option value="cancelada">Cancelada</option>
            </select>
            <span className="campo__ayuda">Solo las publicadas van a aceptar inscripciones.</span>
          </label>
        </fieldset>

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

        <div className="cap-form__acciones">
          <button type="submit" className="boton" disabled={guardando}>
            {guardando ? 'Guardando…' : esNueva ? 'Crear capacitación' : 'Guardar cambios'}
          </button>
          <Link to="/admin/capacitaciones" className="boton boton--secundario">
            Cancelar
          </Link>
          {!esNueva && (
            <button type="button" className="cap-form__eliminar" onClick={eliminar}>
              Eliminar capacitación
            </button>
          )}
        </div>
      </form>
    </section>
  );
}

export default CapacitacionForm;
