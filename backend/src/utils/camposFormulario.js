// Campos del formulario público de inscripción que se pueden configurar por capacitación.
// Nombre, apellido y mail se piden siempre (sin mail no hay confirmación ni certificado).

export const MODOS = ['no_pedir', 'opcional', 'obligatorio'];

export const CAMPOS_CONFIGURABLES = [
  'telefono',
  'dni',
  'cuil',
  'fechaNacimiento',
  'organizacion',
  'cargo',
  'comoSeEntero',
  'restriccionAlimentaria',
];

// Lo que se pedía antes de que existiera la configuración, más la restricción alimentaria como opcional.
// El CUIL se sumó después: no se pide salvo que la capacitación lo elija.
export const CAMPOS_POR_DEFECTO = {
  telefono: 'obligatorio',
  dni: 'opcional',
  cuil: 'no_pedir',
  fechaNacimiento: 'opcional',
  organizacion: 'obligatorio',
  cargo: 'obligatorio',
  comoSeEntero: 'opcional',
  restriccionAlimentaria: 'opcional',
};

export const RESTRICCIONES = ['no', 'celiaco', 'vegano', 'vegetariano', 'otra'];

// Si el precio depende de ser socio (o es exclusiva), hace falta saber la organización
export const requiereOrganizacion = (c) =>
  Boolean(c.exclusivoSocios) || Number(c.costoSocios || 0) !== Number(c.costoNoSocios || 0);

// Configuración completa y válida: completa lo que falte con los valores por defecto,
// descarta valores desconocidos y aplica la regla de la organización
export const resolverCampos = (capacitacion) => {
  const guardados = capacitacion.camposFormulario || {};
  const campos = {};
  for (const campo of CAMPOS_CONFIGURABLES) {
    campos[campo] = MODOS.includes(guardados[campo]) ? guardados[campo] : CAMPOS_POR_DEFECTO[campo];
  }
  if (requiereOrganizacion(capacitacion)) campos.organizacion = 'obligatorio';
  return campos;
};

// Texto de la restricción para listados y Excel
const TEXTOS_RESTRICCION = { no: 'No', celiaco: 'Celíaco', vegano: 'Vegano', vegetariano: 'Vegetariano' };
export const textoRestriccion = ({ restriccionAlimentaria, restriccionOtra }) => {
  if (!restriccionAlimentaria) return '';
  if (restriccionAlimentaria === 'otra') return `Otra: ${restriccionOtra || 'sin detalle'}`;
  return TEXTOS_RESTRICCION[restriccionAlimentaria];
};

// Resumen para el catering: cuántas personas con cada restricción y el detalle de "otra"
export const resumenRestricciones = (inscripciones) => {
  const resumen = { celiaco: 0, vegano: 0, vegetariano: 0, otras: [] };
  for (const i of inscripciones) {
    if (i.restriccionAlimentaria === 'otra') resumen.otras.push(i.restriccionOtra || 'sin detalle');
    else if (i.restriccionAlimentaria in resumen) resumen[i.restriccionAlimentaria] += 1;
  }
  return resumen;
};
