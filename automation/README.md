# Automatización Selenium + JUnit — Registro de Ganado

Dos LLTC contra la app local (`http://localhost:3001`), con **Edge** y **Selenium Manager** (sin driver `.exe` manual).

| ID | Caso | Clase |
|----|------|--------|
| **LLTC-01** | Login exitoso → `/dashboard` | `Lltc01LoginExitosoTest` |
| **LLTC-02** | Registrar animal → aparece en `http://localhost:3001/animals` | `Lltc02RegistrarAnimalTest` |

## Requisitos

- Java 11+
- Maven
- Microsoft Edge instalado
- App corriendo (frontend `:3001`, backend `:3000`) — ver `docs/levantar-proyecto.md`
- Usuario válido (email/password)

## Configurar credenciales

```bash
cd automation
copy src\test\resources\config.properties.example src\test\resources\config.properties
```

Editá `config.properties` con tu correo y contraseña.

Alternativa sin archivo:

```bash
mvn test -Dlogin.email=tu@correo.com -Dlogin.password=tuPassword
```

## Ejecutar

Desde `automation/`:

```bash
# Ambos casos
mvn test

# Solo LLTC-01
mvn test -Dtest=Lltc01LoginExitosoTest

# Solo LLTC-02
mvn test -Dtest=Lltc02RegistrarAnimalTest
```

O en Eclipse/IntelliJ: Run As → JUnit Test sobre cada clase.

## Capturas para el PDF

Por cada LLTC incluí:

1. **Test Case** — tabla ID / precondiciones / pasos / resultado esperado (están en el Javadoc de cada clase)
2. **Código** — IDE con la clase abierta
3. **Ejecución** — Edge con “controlled by automated test software”
4. **Resultado** — consola Maven/JUnit en verde (Passed)
