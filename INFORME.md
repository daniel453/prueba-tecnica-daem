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

**Descripcion del problema:**

**Impacto:**

**Correccion aplicada:**

**Commit:**

---

## REP-05

**Archivo y linea:**

**Descripcion del problema:**

**Impacto:**

**Correccion aplicada:**

**Commit:**

---

## REP-06

**Archivo y linea:**

**Descripcion del problema:**

**Impacto:**

**Correccion aplicada:**

**Commit:**

---

## REP-07

**Archivo y linea:**

**Descripcion del problema:**

**Impacto:**

**Correccion aplicada:**

**Commit:**

---

## Hallazgos propios (opcional)

<!-- Si encontraste bugs adicionales no listados en los reportes, documentalos aqui -->

### Hallazgo 1

**Archivo y linea:**

**Descripcion:**

**Correccion:**

---

## Reflexion final

**Que cambiarias si tuvieras mas tiempo:**

**Que regla del estandar de codigo fue mas dificil de cumplir y por que:**

**Alguna decision tecnica que tomaste y quieras explicar:**
