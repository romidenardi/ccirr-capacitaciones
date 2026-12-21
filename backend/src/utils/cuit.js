// CUIT/CUIL argentino: 11 dígitos, el último es un dígito verificador calculado con los otros diez.

export const soloDigitos = (valor) => String(valor ?? '').replace(/\D/g, '');

// "20301112223" → "20-30111222-3" (para mostrar)
export const formatearCuil = (valor) => {
  const d = soloDigitos(valor);
  return d.length === 11 ? `${d.slice(0, 2)}-${d.slice(2, 10)}-${d.slice(10)}` : d;
};

// CUIL de una persona: CUIT válido que empieza con 20, 23, 24 o 27
export const cuilValido = (valor) => /^(20|23|24|27)/.test(soloDigitos(valor)) && cuitValido(valor);

// El CUIL lleva el DNI en el medio (dígitos 3 a 10, con un cero adelante si el DNI tiene 7)
export const cuilCoincideConDni = (cuil, dni) => soloDigitos(cuil).slice(2, 10) === soloDigitos(dni).padStart(8, '0');

export const cuitValido = (valor) => {
  const cuit = soloDigitos(valor);
  if (!/^\d{11}$/.test(cuit)) return false;
  const pesos = [5, 4, 3, 2, 7, 6, 5, 4, 3, 2];
  const suma = pesos.reduce((total, peso, i) => total + peso * Number(cuit[i]), 0);
  const resto = 11 - (suma % 11);
  const verificador = resto === 11 ? 0 : resto === 10 ? 9 : resto;
  return verificador === Number(cuit[10]);
};
