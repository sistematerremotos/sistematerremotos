-- SismoPaz — Sprint 2: mapa y administración de puntos de evacuación
ALTER TABLE alertas ADD COLUMN IF NOT EXISTS titulo VARCHAR(200);
ALTER TABLE puntos_evac ADD COLUMN IF NOT EXISTS descripcion VARCHAR(500);

INSERT INTO puntos_evac
  (id_macrodistrito, id_estado_punto, id_usuario_registro, nombre, direccion, descripcion, latitud, longitud, capacidad_estimada, activo)
SELECT m.id_macrodistrito, e.id_estado_punto, u.id_usuario, v.nombre, v.direccion, v.descripcion,
       v.latitud, v.longitud, v.capacidad, TRUE
FROM (VALUES
  ('Plaza Murillo', 'Centro', 'Calle Comercio y Ayacucho, Zona Central', 'Espacio abierto central con acceso rápido a vías de evacuación del casco viejo.', -16.495700::numeric, -68.133600::numeric, 1200),
  ('Parque Urbano Central (PUC)', 'Centro', 'Av. del Ejército, Zona Central', 'Área extensa libre de edificios altos, apta para concentración masiva y carpas.', -16.510350::numeric, -68.129480::numeric, 3000),
  ('Plaza del Estudiante', 'Centro', 'Av. 16 de Julio y Villazón', 'Punto de reunión estratégico para universitarios y transeúntes del Prado.', -16.504420::numeric, -68.129960::numeric, 900),
  ('Plaza Abaroa', 'Cotahuma', 'Av. 20 de Octubre, Sopocachi', 'Espacio abierto de referencia para evacuación del sector de Sopocachi.', -16.514240::numeric, -68.127540::numeric, 1000),
  ('Plaza San Francisco', 'Centro', 'Av. Mariscal Santa Cruz', 'Área abierta de fácil acceso en el centro urbano.', -16.496950::numeric, -68.137010::numeric, 1400),
  ('Plaza Villarroel', 'Periférica', 'Av. Busch, Miraflores', 'Punto amplio para reunión y coordinación de emergencia.', -16.489160::numeric, -68.121870::numeric, 1800),
  ('Estadio Hernando Siles', 'Centro', 'Calle Hugo Estrada, Miraflores', 'Explanadas y accesos amplios para concentración temporal.', -16.499550::numeric, -68.122660::numeric, 2500),
  ('Plaza Humboldt', 'Sur', 'Calle 8 de Calacoto', 'Punto abierto de evacuación para la zona de Calacoto.', -16.539450::numeric, -68.078420::numeric, 900),
  ('Parque de Cota Cota', 'Sur', 'Calle 30 de Cota Cota', 'Área verde abierta para concentración vecinal.', -16.544510::numeric, -68.065650::numeric, 1600),
  ('Plaza San Pedro', 'Cotahuma', 'Calle Colombia y Zoilo Flores', 'Punto de reunión accesible para el sector oeste del centro.', -16.499740::numeric, -68.143470::numeric, 800)
) AS v(nombre, macro, direccion, descripcion, latitud, longitud, capacidad)
JOIN macrodistritos m ON m.nombre = v.macro
JOIN estados_punto_evac e ON e.nombre = 'Disponible'
JOIN usuarios u ON u.correo = 'admin@sismopaz.bo'
WHERE NOT EXISTS (SELECT 1 FROM puntos_evac p WHERE lower(p.nombre) = lower(v.nombre));
