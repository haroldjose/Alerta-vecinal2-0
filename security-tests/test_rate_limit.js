const URL = 'https://us-central1-alerta-vecinal-297eb.cloudfunctions.net/resolveLogin';

async function llamar(i, cabecera) {
  const headers = { 'Content-Type': 'application/json' };
  if (cabecera) headers['X-Forwarded-For'] = cabecera;
  const r = await fetch(URL, {
    method: 'POST',
    headers,
    body: JSON.stringify({ username: 'usuario99' }), // un usuario que NO existe
  });
  return r.status;
}

async function prueba(nombre, fnCabecera) {
  const estados = {};
  for (let i = 1; i <= 30; i++) {
    const s = await llamar(i, fnCabecera(i));
    estados[s] = (estados[s] || 0) + 1;
  }
  console.log(nombre, estados);
}

(async () => {
  // A: sin tocar el encabezado 
  await prueba('A (sin encabezado)  ', () => null);

  console.log('Esperando 70 s para que se reinicie la ventana...');
  await new Promise((r) => setTimeout(r, 70000));

  // B: encabezado distinto en cada llamada
  await prueba('B (XFF cambiante)   ', (i) => `10.0.0.${i}`);
})();