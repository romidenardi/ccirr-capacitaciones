import { useState } from 'react';
import { Link } from 'react-router-dom';
import { getModeloSocios, importarSocios } from '../../api/empresas.api.js';
import { mensajeDeError } from '../../api/axios.js';
import { descargar } from '../../utils/archivosNavegador.js';
import { formatearCuit } from '../../utils/empresaForm.js';
import './ImportarSocios.css';

// Cuántas filas se muestran de cada lista en la revisión (el resto se resume)
const VISIBLES = 100;

const plural = (n, una, varias) => `${n} ${n === 1 ? una : varias}`;

const NOMBRES_CAMBIO = {
  cuit: 'CUIT',
  nombre: 'nombre',
  rubro: 'rubro',
  emailContacto: 'mail',
  esSocia: 'pasa a socia',
  pendienteRevision: 'queda revisada',
};

const describirCambios = (cambios) =>
  Object.entries(cambios)
    .map(([campo, valor]) => {
      if (campo === 'esSocia' || campo === 'pendienteRevision') return NOMBRES_CAMBIO[campo];
      return `${NOMBRES_CAMBIO[campo]}: ${campo === 'cuit' ? formatearCuit(valor) : valor}`;
    })
    .join(' · ');

function Resto({ total }) {
  if (total <= VISIBLES) return null;
  return <p className="texto-suave">Y {plural(total - VISIBLES, 'fila más', 'filas más')}.</p>;
}

// Importa el padrón de socios desde Excel: primero muestra qué va a pasar y después importa
function ImportarSocios() {
  const [archivo, setArchivo] = useState(null);
  const [revision, setRevision] = useState(null);
  const [resultado, setResultado] = useState(null);
  const [trabajando, setTrabajando] = useState(false);
  const [error, setError] = useState('');
  const [claveArchivo, setClaveArchivo] = useState(0);

  const elegir = (event) => {
    setArchivo(event.target.files[0] || null);
    setRevision(null);
    setResultado(null);
    setError('');
  };

  const reiniciar = () => {
    setArchivo(null);
    setRevision(null);
    setResultado(null);
    setError('');
    setClaveArchivo((n) => n + 1);
  };

  const enviar = async (confirmar) => {
    setTrabajando(true);
    setError('');
    try {
      const respuesta = await importarSocios(archivo, confirmar);
      if (confirmar) {
        setResultado(respuesta);
        setRevision(null);
      } else {
        setRevision(respuesta);
      }
    } catch (err) {
      setError(mensajeDeError(err));
    } finally {
      setTrabajando(false);
    }
  };

  const bajarModelo = async () => {
    try {
      descargar(await getModeloSocios(), 'socios-modelo.xlsx');
    } catch (err) {
      setError(mensajeDeError(err));
    }
  };

  const aImportar = revision ? revision.crear.length + revision.actualizar.length : 0;

  return (
    <section className="importar">
      <p>
        <Link to="/admin/empresas">Volver a empresas</Link>
      </p>
      <h1>Importar socios desde Excel</h1>
      <p className="importar__intro">
        Cada fila del Excel queda cargada como empresa socia. Cuando se sumen socios, podés importar un Excel nuevo: no
        se borra ninguna empresa ni se le quita la condición de socia a nadie.
      </p>

      <div className="importar__paso">
        <h2>1. Prepará el Excel</h2>
        <p>La primera fila tiene que tener los títulos de las columnas:</p>
        <ul className="importar__columnas">
          <li>
            <strong>CUIT</strong> y <strong>Empresa</strong>: obligatorias.
          </li>
          <li>
            <strong>Rubro</strong> y <strong>Email</strong>: opcionales. El mail es al que llega el acceso de la
            empresa.
          </li>
        </ul>
        <p className="texto-suave">
          Si una empresa ya está cargada (por CUIT), se actualizan sus datos con los del Excel. Una celda vacía no borra
          lo que ya tenía.
        </p>
        <button type="button" className="boton boton--secundario" onClick={bajarModelo}>
          Descargar planilla modelo
        </button>
      </div>

      <div className="importar__paso">
        <h2>2. Subilo y revisá</h2>
        <label className="campo importar__archivo">
          <span className="campo__etiqueta">Excel con los socios (.xlsx, hasta 5 MB)</span>
          <input
            key={claveArchivo}
            type="file"
            accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            onChange={elegir}
          />
        </label>
        <button type="button" className="boton" onClick={() => enviar(false)} disabled={!archivo || trabajando}>
          {trabajando && !revision ? 'Revisando…' : 'Revisar el archivo'}
        </button>
      </div>

      {error && (
        <p className="mensaje-error" role="alert">
          {error}
        </p>
      )}

      {revision && (
        <div className="importar__paso">
          <h2>3. Confirmá la importación</h2>
          <ul className="importar__resumen">
            <li>
              <span className="estado estado--publicada">{revision.crear.length}</span> empresas nuevas
            </li>
            <li>
              <span className="estado estado--atencion">{revision.actualizar.length}</span> ya cargadas que se
              actualizan
            </li>
            <li>
              <span className="estado">{revision.sinCambios.length}</span> ya cargadas, sin cambios
            </li>
            <li>
              <span className="estado estado--cancelada">{revision.errores.length}</span> filas con errores, que no se
              importan
            </li>
          </ul>

          {revision.errores.length > 0 && (
            <>
              <h3>Filas con errores</h3>
              <p className="texto-suave">
                Podés importar igual las demás, o corregir estas filas en el Excel y volver a revisarlo.
              </p>
              <div className="tabla-contenedor">
                <table className="tabla">
                  <thead>
                    <tr>
                      <th>Fila</th>
                      <th>CUIT</th>
                      <th>Empresa</th>
                      <th>Problema</th>
                    </tr>
                  </thead>
                  <tbody>
                    {revision.errores.slice(0, VISIBLES).map((e) => (
                      <tr key={e.fila}>
                        <td>{e.fila}</td>
                        <td>{e.cuit}</td>
                        <td>{e.nombre}</td>
                        <td>{e.mensaje}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Resto total={revision.errores.length} />
            </>
          )}

          {revision.advertencias.length > 0 && (
            <>
              <h3>Avisos</h3>
              <ul>
                {revision.advertencias.slice(0, VISIBLES).map((a) => (
                  <li key={a.fila}>
                    Fila {a.fila} ({a.nombre}): {a.mensaje}
                  </li>
                ))}
              </ul>
              <Resto total={revision.advertencias.length} />
            </>
          )}

          {revision.crear.length > 0 && (
            <>
              <h3>Empresas nuevas</h3>
              <div className="tabla-contenedor">
                <table className="tabla">
                  <thead>
                    <tr>
                      <th>CUIT</th>
                      <th>Empresa</th>
                      <th>Rubro</th>
                      <th>Mail</th>
                    </tr>
                  </thead>
                  <tbody>
                    {revision.crear.slice(0, VISIBLES).map((c) => (
                      <tr key={c.fila}>
                        <td>{formatearCuit(c.datos.cuit)}</td>
                        <td>{c.datos.nombre}</td>
                        <td>{c.datos.rubro}</td>
                        <td>{c.datos.emailContacto}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Resto total={revision.crear.length} />
            </>
          )}

          {revision.actualizar.length > 0 && (
            <>
              <h3>Empresas ya cargadas que se actualizan</h3>
              <div className="tabla-contenedor">
                <table className="tabla">
                  <thead>
                    <tr>
                      <th>Empresa</th>
                      <th>Qué cambia</th>
                    </tr>
                  </thead>
                  <tbody>
                    {revision.actualizar.slice(0, VISIBLES).map((a) => (
                      <tr key={a.fila}>
                        <td>{a.nombreActual}</td>
                        <td>{describirCambios(a.cambios)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Resto total={revision.actualizar.length} />
            </>
          )}

          <div className="importar__acciones">
            <button type="button" className="boton" onClick={() => enviar(true)} disabled={!aImportar || trabajando}>
              {trabajando ? 'Importando…' : `Importar ${plural(aImportar, 'empresa', 'empresas')}`}
            </button>
            <button type="button" className="boton boton--secundario" onClick={reiniciar} disabled={trabajando}>
              Elegir otro archivo
            </button>
            {!aImportar && <span className="texto-suave">No hay nada nuevo para importar.</span>}
          </div>
        </div>
      )}

      {resultado && (
        <div className="mensaje-ok importar__listo" role="status">
          <p>
            Listo: se cargaron {plural(resultado.crear.length, 'empresa nueva', 'empresas nuevas')} y se{' '}
            {resultado.actualizar.length === 1 ? 'actualizó' : 'actualizaron'}{' '}
            {plural(resultado.actualizar.length, 'ya cargada', 'ya cargadas')}, todas como socias.
            {resultado.errores.length > 0 &&
              ` ${plural(resultado.errores.length, 'fila quedó', 'filas quedaron')} sin importar por errores.`}
          </p>
          <p>
            <Link to="/admin/empresas">Ver las empresas</Link>
          </p>
          <p>
            <button type="button" className="boton boton--secundario" onClick={reiniciar}>
              Importar otro Excel
            </button>
          </p>
        </div>
      )}
    </section>
  );
}

export default ImportarSocios;
