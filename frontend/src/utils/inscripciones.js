// Textos y conversiones de las inscripciones en administración

export const ESTADOS_PAGO = {
  sin_costo: { texto: 'Sin costo', clase: '' },
  pendiente: { texto: 'Pendiente', clase: 'estado--revisar' },
  revisar: { texto: 'Comprobante a revisar', clase: 'estado--atencion' },
  confirmado: { texto: 'Confirmado', clase: 'estado--publicada' },
  rechazado: { texto: 'Rechazado', clase: 'estado--cancelada' },
};

export const FILTROS_PAGO = [
  { valor: '', texto: 'Todos los pagos' },
  { valor: 'revisar', texto: 'Comprobante a revisar' },
  { valor: 'pendiente', texto: 'Pendiente (sin comprobante)' },
  { valor: 'confirmado', texto: 'Confirmado' },
  { valor: 'rechazado', texto: 'Rechazado' },
  { valor: 'sin_costo', texto: 'Sin costo' },
];

export const VALORES_INSCRIPCION_ADMIN = {
  nombre: '',
  apellido: '',
  email: '',
  telefono: '',
  dni: '',
  cuil: '',
  fechaNacimiento: '',
  cuit: '',
  organizacion: '',
  cargo: '',
  esSocio: false,
  monto: '',
  comoSeEntero: '',
  restriccionAlimentaria: '',
  restriccionOtra: '',
};

const texto = (v) => (v === null || v === undefined ? '' : String(v));

export const inscripcionAFormulario = (i) => ({
  nombre: texto(i.nombre),
  apellido: texto(i.apellido),
  email: texto(i.email),
  telefono: texto(i.telefono),
  dni: texto(i.dni),
  cuil: texto(i.cuil),
  fechaNacimiento: texto(i.fechaNacimiento),
  cuit: texto(i.cuit),
  organizacion: texto(i.organizacion),
  cargo: texto(i.cargo),
  esSocio: Boolean(i.esSocio),
  monto: i.monto ? String(Number(i.monto)) : '',
  comoSeEntero: texto(i.comoSeEntero),
  restriccionAlimentaria: texto(i.restriccionAlimentaria),
  restriccionOtra: texto(i.restriccionOtra),
});

// En la edición, el CUIT no se cambia desde acá (la empresa se vincula aparte)
export const aEnvioEdicion = ({ cuit, ...resto }) => resto;

// "2 celíacos, 1 vegano y 1 otra (sin lactosa)". Vacío si nadie indicó restricciones.
export const textoResumenRestricciones = (r) => {
  if (!r) return '';
  const partes = [];
  const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
  if (r.celiaco) partes.push(plural(r.celiaco, 'celíaco', 'celíacos'));
  if (r.vegano) partes.push(plural(r.vegano, 'vegano', 'veganos'));
  if (r.vegetariano) partes.push(plural(r.vegetariano, 'vegetariano', 'vegetarianos'));
  if (r.otras?.length) partes.push(`${plural(r.otras.length, 'otra', 'otras')} (${r.otras.join(', ')})`);
  if (partes.length <= 1) return partes.join('');
  return `${partes.slice(0, -1).join(', ')} y ${partes.at(-1)}`;
};
