import { useEffect, useState } from 'react';

// Muestra una imagen que pide sesión (firma o logo): la descarga una vez con el token y la muestra.
// Para volver a pedirla (por ejemplo, después de cambiarla), cambiá la `key` del componente.
function ImagenPrivada({ pedir, alt, className }) {
  const [url, setUrl] = useState(null);

  useEffect(() => {
    let activa = true;
    let creada = null;
    pedir()
      .then((archivo) => {
        if (!activa) return;
        creada = URL.createObjectURL(archivo);
        setUrl(creada);
      })
      .catch(() => {});
    return () => {
      activa = false;
      if (creada) URL.revokeObjectURL(creada);
    };
    // Solo al montarse: `pedir` suele ser una función nueva en cada render
  }, []);

  return url ? <img src={url} alt={alt} className={className} /> : <span className={className} aria-hidden="true" />;
}

export default ImagenPrivada;
