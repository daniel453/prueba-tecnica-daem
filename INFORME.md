# INFORME.md — Daniel Alejandro Rodriguez Arciniegas

> Completa este documento para cada bug encontrado.
> Una explicacion honesta y razonada vale mas que una correccion sin justificacion.

---

## REP-01

**Archivo y linea:** backend/src/auth/jwt.guard.ts:18-21

**Descripcion del problema:**
Si el usuario llama a un endpoint sin enviar el token, el mensaje de error
incluye la ruta a la que estaba intentando entrar y la IP desde la que
llamo. Es informacion interna que no tiene por que ver el cliente.

**Impacto:**
Es una fuga de informacion. No tira el sistema, pero le da pistas a
cualquiera que este probando la API: que rutas existen, que IPs maneja el
servidor por dentro... cosas que ayudan si alguien quiere atacar despues.

**Correccion aplicada:**
Cambiado el mensaje por uno generico: "Token no proporcionado". Sin path
ni IP. Si en algun momento se quiere registrar quien intenta entrar sin
token, eso va a los logs del servidor, no a la respuesta del cliente.

**Commit:** fix(auth): REP-01 - no exponer path/IP en error de token ausente

---

## REP-02

**Archivo y linea:** backend/src/auth/jwt.guard.ts:29-34

**Descripcion del problema:**
El guard tiene un `catch` que ignora el error y devuelve `true`. O sea que
si el token esta caducado, mal firmado o es texto cualquiera, pasa igual.
La autenticacion no esta protegiendo nada.

**Impacto:**
Critico. Bypass de login: con cualquier token se accede a los datos.

**Correccion aplicada:**
El catch ahora lanza `UnauthorizedException('Token invalido')`. Cubre los
tres motivos por los que verifyAsync puede fallar: expirado, firma mala
o malformado.

**Commit:** fix(auth): REP-02 - rechazar tokens invalidos en JwtGuard

---

## REP-03

**Archivo y linea:** frontend/src/components/EmpresaSelector.tsx:9-14

**Descripcion del problema:**
La funcion `getFreshness` calcula los minutos desde la ultima sync, pero
los extremos estan invertidos: marca como "ok" las empresas con datos
viejos (>30 min) y como "stale" las recientes (<5 min).

**Impacto:**
UX y confianza en los datos. El usuario ve verde donde deberia haber rojo
y toma decisiones con datos que cree frescos.

**Correccion aplicada:**
Invertidas las dos ramas: <5 min -> ok, <30 -> warning, resto -> stale.

**Commit:** fix(frontend): REP-03 - corregir logica de frescura invertida

---

## REP-04

**Archivo y linea:**
- frontend/src/services/api.ts:33-35
- frontend/src/components/EmpresaSelector.tsx:36 y zona del render

**Descripcion del problema:**
Si la peticion a /empresas falla (401, 500, red caida), la pantalla
quedaba vacia. Dos cosas mal: api.ts devolvia array vacio en vez de
lanzar el error, y el componente guardaba el error en estado pero
nunca lo renderizaba.

**Impacto:**
UX. El usuario no distingue entre "no hay empresas" y "fallo algo".
No puede reintentar porque no sabe que ocurrio.

**Correccion aplicada:**
- api.ts: ahora lanza Error con el status cuando la respuesta no es ok.
- EmpresaSelector: añadido bloque que muestra el mensaje en rojo cuando
  hay error.

**Commit:** fix(frontend): REP-04 - mostrar error al fallar carga de empresas

---

## REP-05

**Archivo y linea:** backend/src/empresas/empresas.service.ts:12-22

**Descripcion del problema:**
`findAll` hace `SELECT ... FROM empresas` sin WHERE y luego filtra las
activas en JS con `.filter()`. Trae toda la tabla aunque la mitad este
inactiva, y solo despues descarta filas en memoria.

**Impacto:**
Rendimiento. La query crece con el total de filas, no con las activas.
En produccion con 10K empresas se transfieren todas para descartar
una parte en JS. Tambien gasta memoria en el backend con filas que no
van en la respuesta.

**Correccion aplicada:**
Añadido `WHERE activa = true` a la query y eliminado el filter en JS.
Ahora la BD ya devuelve solo lo que se va a usar.

**Commit:** fix(backend): REP-05 - filtrar empresas activas en SQL en vez de en memoria

---

## REP-06

**Archivo y linea:** backend/src/empresas/empresas.controller.ts:26-39

**Descripcion del problema:**
Cuando la consulta a /empresas falla, el catch devuelve el stack trace
del error dentro del body de la respuesta (campo `detail`). Eso expone
rutas internas, nombres de archivos del backend y versiones de
dependencias al cliente.

**Impacto:**
Seguridad. Cualquiera que provoque un 500 ve trozos del codigo del
servidor. Util para alguien preparando un ataque mas dirigido.

**Correccion aplicada:**
Quitado el campo `detail` de la respuesta. El error real se sigue
registrando en los logs del servidor con `console.error` para que el
equipo pueda diagnosticarlo, pero el cliente solo recibe el mensaje
generico.

**Commit:** fix(backend): REP-06 - no exponer stack trace en respuesta de error

---

## REP-07

**Archivo y linea:** backend/src/auth/auth.service.ts:19-25

**Descripcion del problema:**
El payload del JWT incluye el campo `password` con la contraseña del
usuario. El payload de un JWT va firmado pero no cifrado — esta en
base64, asi que cualquiera que vea el token puede decodificarlo y leer
la password en claro.

**Impacto:**
Seguridad alto. Si el token se filtra (logs, historial del navegador,
una cabecera capturada) la contraseña queda expuesta. La password
nunca deberia salir del backend.

**Correccion aplicada:**
Eliminado `password` del payload. El token sigue llevando `sub`,
`email` y `rol`, que es lo que necesita el guard.

**Commit:** fix(auth): REP-07 - no incluir password en el payload del JWT

---

## Hallazgos propios (opcional)

<!-- Si encontraste bugs adicionales no listados en los reportes, documentalos aqui -->

### Hallazgo 1 — SQL Injection en getResumen

**Archivo y linea:** backend/src/empresas/empresas.service.ts:41-53

**Descripcion:**
La query del resumen interpola `empresaId`, `ejercicio` y `mes`
directamente en el string SQL en vez de usar parametros. El estandar
del README lo prohibe expresamente.

Hoy no es explotable en vivo porque hay un check parametrizado mas
arriba que verifica que la empresa exista (linea 30-33), y porque la
columna id es varchar(10) y no cabe un payload entero. Pero esas dos
protecciones son accidentales — si en una refactor desaparece el
check de arriba, queda una inyeccion directa.

**Correccion:**
Pasada la query a parametros $1, $2, $3 con el array
[empresaId, ejercicio, mes]. Misma logica, sin riesgo de inyeccion.

**Commit:** fix(backend): HALL-1 - parametrizar query de resumen para evitar SQL Injection

---

### Hallazgo 2 — Falta validacion de rango en mes/ejercicio

**Archivo y linea:** backend/src/empresas/empresas.controller.ts:9-17 y 42-57

**Descripcion:**
El DTO solo verifica que sean numericos, no que esten en rango.
`mes=0`, `mes=13` o `ejercicio=9999` pasan tranquilamente y la API
devuelve 200 con totales a cero, como si no hubiera datos. El cliente
no distingue entre "no hay apuntes ese mes" y "el mes ni existe".

**Correccion:**
Migrado el DTO a usar class-validator con `@IsInt`, `@Min`, `@Max` y
`@Type(() => Number)` para que el ValidationPipe global transforme y
valide en una sola pasada. Eliminado el parseInt manual del controller.
Ahora `mes=13` devuelve 400 con mensaje claro.

**Commit:** fix(backend): HALL-2 - validar rango de mes y ejercicio con class-validator

---

### Hallazgo 3 — Tipos `any` violando el estandar

**Archivo y linea:**
- backend/src/auth/jwt.guard.ts:27
- frontend/src/services/api.ts:21

**Descripcion:**
Dos sitios usan `as any` / `: any`. El README los prohibe
explicitamente en la seccion "Estandar de codigo". Saltarse esos
checks es perder visibilidad sobre la forma real de los datos.

**Correccion:**
- Backend: definido `JwtPayload` con la forma real del token y un
  `AuthenticatedRequest` que extiende `Request` con un campo `user`
  tipado. El guard tipa lo que mete en la request y los consumidores
  la pueden leer sin volver a castear. Tambien tipado `verifyAsync<JwtPayload>`.
- Frontend: definido `LoginResponse { access_token: string }` y
  cambiado el cast.

**Commit:** chore(types): HALL-3 - eliminar `any` en jwt.guard y api

---

### Hallazgo 4 — Off-by-one en nombreMes

**Archivo y linea:** frontend/src/lib/formatters.ts:30-36

**Descripcion:**
La funcion `nombreMes` indexa `MESES[mes]` cuando recibe meses 1-12,
pero el array empieza en 0. Resultado: `nombreMes(1)` devuelve
"Febrero", no "Enero". Hay un offset de 1 en todos los meses.

**Correccion:**
Cambiado a `MESES[mes - 1]`. De paso, refactorizado `EmpresaDetalle`
para usar `nombreMes` en lugar de duplicar el array de meses como
constante local. Asi el dropdown y la cabecera "Mostrando:" tiran del
mismo origen.

**Commit:** fix(frontend): HALL-4 - corregir off-by-one en nombreMes y reusar en EmpresaDetalle

---

### Observacion 1 — Cast inseguro en reportes.service.ts

**Archivo y linea:** backend/src/reportes/reportes.service.ts:51-53

**Descripcion:**
`formatearImporte` recibe `number | string` y hace
`(importe as number).toFixed(2)`. Si llega un string, peta en
runtime. Encima el cast oculta el problema en compilacion.

**Por que no lo toco:**
El archivo entero esta marcado como deprecated y desconectado del
sistema (`reportes.module` no existe, el unico metodo expuesto
lanza `Not implemented`). Tocarlo es trabajar codigo muerto. Si en
algun momento se reactiva, hay que volver aqui antes.

---

### Observacion 2 — LoggerMiddleware desactivado

**Archivo y linea:** backend/src/common/logger.middleware.ts

**Descripcion:**
Hay un middleware de logging escrito pero no registrado en
AppModule. El propio archivo explica por que: si se loggea el body
de los requests pueden quedar passwords y tokens en los logs.

**Por que no lo toco:**
Activarlo sin filtrar campos sensibles seria un regreso al problema
original. Refactorizarlo para sanitizar el body es una tarea propia
que requiere acordar la lista de campos sensibles. Fuera de scope
de esta entrega.

---

## Setup necesario para que docker arranque el proyecto

El repo tal y como llego no levantaba con `docker compose up`. Lo que
hice antes de tocar los REP-XX:

1. **Faltaban los `package-lock.json`** en `backend/` y `frontend/`.
   El Dockerfile usa `npm ci`, que exige lockfile. Generados con
   `npm install --package-lock-only` en cada carpeta.

2. **Faltaba `@types/express` en backend.** Sin el, `jwt.guard.ts`
   no compilaba (import { Request } from 'express'). Anadido a
   devDependencies.

3. **El frontend no tenia scaffolding de Vite/React.** Solo habia
   componentes sueltos en `src/`, sin `index.html`, sin `main.tsx`,
   sin `App.tsx`, sin `vite.config.ts`, sin tsconfig. Creados
   con la configuracion minima para que Vite arranque y monte React
   18 con Tailwind.

4. **`docker-compose.yml` traia el atributo obsoleto `version: '3.9'`.**
   Eliminado (compose lo ignora y avisa).

5. **El puerto 3000 estaba ocupado en mi maquina** por otro contenedor.
   Cambie el mapeo del backend a `3001:3000` y ajuste `VITE_API_URL`
   en consecuencia. Si en otra maquina el 3000 esta libre, basta
   con volver al mapeo original.

6. **Hot-reload no funcionaba** porque el codigo se copiaba dentro
   de la imagen en build pero no se montaba en runtime. Anadidos
   volumes en `docker-compose.yml` (`./backend:/app` + anonymous
   `/app/node_modules`, igual para frontend) y el flag `--poll` en
   `ts-node-dev` para que detecte cambios en Docker on Windows.

Para arrancar:

```bash
docker compose up --build   # primera vez, baja imagenes y construye
# luego basta con:
docker compose up
```

- Frontend: http://localhost:5173
- Backend:  http://localhost:3001
- Credenciales: admin@daem.es / test1234

---

## Reflexion final

**Que cambiarias si tuvieras mas tiempo:**

- Tests. No hay ninguno y un guard de autenticacion, una query
  parametrizada y una validacion de rango son justo lo que tendria
  que estar cubierto.
- El chart mensual hace 12 llamadas en paralelo al endpoint de
  resumen. Funciona, pero la solucion correcta es un endpoint que
  devuelva todo el ejercicio en una sola query agregando por mes.
  No lo hice por no tocar la superficie publica de la API en esta
  entrega, pero queda como deuda obvia.
- Sacar el state de carga de EmpresaDetalle a un hook propio
  (`useResumen`) para dejar el componente solo presentacional.
- Reactivar el LoggerMiddleware con sanitizacion de campos
  sensibles. Hoy esta apagado por miedo, lo cual no es solucion.

**Que regla del estandar de codigo fue mas dificil de cumplir y por que:**

"Cero filtros en memoria que deberian hacerse en la query SQL".
En REP-05 era directo. Pero el chart termino haciendo 12 fetches
separados — no es un filtro en memoria tecnicamente, pero rompe el
mismo principio: la BD podria devolver todo agregado en una sola
query y en su lugar el cliente orquesta 12 llamadas. Para
cumplirlo del todo habria que anadir un endpoint nuevo, y eso se me
salia del scope de la entrega. Queda apuntado.

**Alguna decision tecnica que tomaste y quieras explicar:**

El boton "Buscar" con patron pending + commit.

La primera version cacheaba los 12 meses y al cambiar el selector
de mes solo refiltraba en memoria. Eficiente, sin llamadas extra.
Pero en pruebas no daba sensacion de "estaba buscando" porque no
habia feedback visible. Cambie a: cada Buscar hace una llamada real
al backend para la tupla seleccionada, y el chart tiene su propio
fetch separado (solo se dispara cuando cambia el ejercicio).

Era una decision entre eficiencia y feedback. Para una herramienta
donde el usuario espera "click = consulta", el feedback gana. La
eficiencia se recupera el dia que exista el endpoint agregado del
punto anterior.
