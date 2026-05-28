# INFORME.md — [Tu nombre]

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

## Reflexion final

**Que cambiarias si tuvieras mas tiempo:**

**Que regla del estandar de codigo fue mas dificil de cumplir y por que:**

**Alguna decision tecnica que tomaste y quieras explicar:**
