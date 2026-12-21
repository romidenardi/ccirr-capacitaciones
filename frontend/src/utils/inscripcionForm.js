// Reglas del formulario público de inscripción

// Hasta cuántas personas se pueden inscribir en un mismo formulario (igual que el backend)
export const MAXIMO_PERSONAS = 10;

// Datos de cada persona. La primera es quien completa el formulario.
let contador = 0;
export const personaVacia = () => ({
  _clave: `persona-${(contador += 1)}`,
  nombre: '',
  apellido: '',
  email: '',
  telefono: '',
  dni: '',
  cuil: '',
  fechaNacimiento: '',
  cargo: '',
  restriccionAlimentaria: '',
  restriccionOtra: '',
});

// Lo que va una sola vez por formulario: la organización (común a todas las personas) y el cierre
export const VALORES_INSCRIPCION = {
  cuit: '',
  organizacion: '',
  esSocio: '', // 'si' | 'no' (solo se pregunta si la organización no está cargada)
  comoSeEntero: '',
  consentimiento: false,
  sitioWeb: '', // campo trampa para robots: queda vacío
};

export const valoresIniciales = () => ({ ...VALORES_INSCRIPCION, personas: [personaVacia()] });

export const CANALES = [
  { valor: 'mail', texto: 'Mail del CCIRR' },
  { valor: 'whatsapp', texto: 'WhatsApp' },
  { valor: 'web', texto: 'Sitio web' },
  { valor: 'redes', texto: 'Redes sociales' },
  { valor: 'colega', texto: 'Me lo comentó alguien' },
  { valor: 'otro', texto: 'Otro' },
];

// Lo que paga según sea socio o no (null = sin costo). Igual que el backend.
export const montoAPagar = (capacitacion, esSocio) => {
  const costo = esSocio ? capacitacion.costoSocios : capacitacion.costoNoSocios;
  const numero = costo === null || costo === undefined ? 0 : Number(costo);
  return numero > 0 ? numero : null;
};

// Si es socio: lo dice la empresa registrada o, si es nueva, lo que responde la persona. null = todavía no se sabe.
export const esSocioEfectivo = (empresa, respuesta) => {
  if (empresa?.encontrada) return empresa.esSocia;
  if (respuesta === 'si') return true;
  if (respuesta === 'no') return false;
  return null;
};

export const TIPOS_COMPROBANTE = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'];
export const MAXIMO_COMPROBANTE = 5 * 1024 * 1024;

// Arma el envío (multipart: datos + archivo). Las personas van en una lista; la organización, una vez.
export const armarEnvio = (form, { empresa, comprobante }) => {
  const datos = new FormData();
  const personas = form.personas.map(({ _clave, ...persona }) => persona);
  datos.append('personas', JSON.stringify(personas));
  datos.append('comoSeEntero', form.comoSeEntero);
  datos.append('sitioWeb', form.sitioWeb);
  // Sin búsqueda de CUIT (la organización no se pide o quedó vacía): no se envía organización
  datos.append('cuit', empresa ? form.cuit : '');
  datos.append('organizacion', empresa?.encontrada ? empresa.nombre : empresa ? form.organizacion : '');
  datos.append('esSocio', String(esSocioEfectivo(empresa, form.esSocio) === true));
  datos.append('consentimiento', String(form.consentimiento));
  if (comprobante) datos.append('comprobante', comprobante);
  return datos;
};
