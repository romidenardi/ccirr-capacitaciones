// Campos configurables del formulario público (misma regla que el backend)

export const CAMPOS = [
  { campo: 'telefono', texto: 'Teléfono' },
  { campo: 'dni', texto: 'DNI' },
  { campo: 'cuil', texto: 'CUIL' },
  { campo: 'fechaNacimiento', texto: 'Fecha de nacimiento' },
  { campo: 'organizacion', texto: 'Organización (CUIT, nombre y si es socia)' },
  { campo: 'cargo', texto: 'Cargo' },
  { campo: 'comoSeEntero', texto: '¿Cómo te enteraste?' },
  { campo: 'restriccionAlimentaria', texto: 'Restricción alimentaria' },
];

export const MODOS = [
  { valor: 'no_pedir', texto: 'No pedir' },
  { valor: 'opcional', texto: 'Opcional' },
  { valor: 'obligatorio', texto: 'Obligatorio' },
];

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

export const RESTRICCIONES = [
  { valor: 'no', texto: 'No' },
  { valor: 'celiaco', texto: 'Celíaco' },
  { valor: 'vegano', texto: 'Vegano' },
  { valor: 'vegetariano', texto: 'Vegetariano' },
  { valor: 'otra', texto: 'Otra' },
];

// Si el precio depende de ser socio (o es exclusiva), la organización tiene que ser obligatoria
export const requiereOrganizacion = (c) =>
  Boolean(c.exclusivoSocios) || Number(c.costoSocios || 0) !== Number(c.costoNoSocios || 0);

export const resolverCampos = (c) => {
  const guardados = c.camposFormulario || {};
  const validos = MODOS.map((m) => m.valor);
  const campos = {};
  for (const { campo } of CAMPOS) {
    campos[campo] = validos.includes(guardados[campo]) ? guardados[campo] : CAMPOS_POR_DEFECTO[campo];
  }
  if (requiereOrganizacion(c)) campos.organizacion = 'obligatorio';
  return campos;
};

// Etiqueta de un campo en el formulario público: "DNI" o "DNI (opcional)"
export const etiqueta = (texto, modo) => (modo === 'opcional' ? `${texto} (opcional)` : texto);
