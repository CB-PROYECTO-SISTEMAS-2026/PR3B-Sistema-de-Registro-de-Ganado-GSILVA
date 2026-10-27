# Validación de actividades

Alcance: actividades y sus registros; sin cambios al esquema de base de datos, animales, corrales, usuarios ni autenticación.

- Fecha límite opcional: desde hoy hasta el 31 de diciembre del año actual. Una fecha existente puede conservarse al editar otros datos, aunque esté vencida.
- Vacunación, pesaje e inseminación: no anteriores al nacimiento de los animales seleccionados. Si no consta nacimiento, se utiliza su fecha de registro.
- Parto, chequeo y pérdida de preñez: no anteriores al servicio reproductivo asociado.
- Se admiten fechas posteriores a hoy hasta el 31 de diciembre del año actual, conforme a la aclaración de la usuaria.
- Formulario y backend aplican los mismos límites; los pesajes importados también validan cada fila.
- El día actual se calcula en `America/La_Paz`.
- Con conexión, el listado y las operaciones de actividades consultan la API, incluso cuando existe PowerSync. Sin conexión, se mantiene el respaldo local. Esto evita ocultar los registros especializados guardados por API mientras la copia local está vacía o retrasada.

Desde `backend`, ejecutar las pruebas aisladas:

```powershell
node --experimental-vm-modules node_modules/jest/bin/jest.js --config ./src/modules/activity/jest.config.cjs --runInBand
```

Se usa una configuración aislada para soportar Nest 12 ESM y TypeScript 6 sin alterar la configuración general de pruebas.

Para iniciar en Windows, en dos terminales:

```powershell
# Desde backend
npm.cmd run start:dev
# Desde frontend
npm.cmd run dev
```

Si faltan dependencias, instalarlas desde cada carpeta con `npm.cmd ci`. Para sincronizar el cliente generado con el esquema existente, ejecutar `npx.cmd prisma generate` desde `backend`; esto no migra ni modifica la base de datos.

Comprobaciones realizadas: TypeScript en ambos proyectos, ESLint en los archivos de actividades, 31 pruebas automatizadas, HTTP 200 en `/activities` del frontend y HTTP 401 sin sesión en `/activities` del backend. Se probó además el guardado y listado contra PostgreSQL con datos temporales y reversión completa de la transacción. No se verificó la apariencia ni una sesión autenticada en un navegador.

## Error 500 al ingresar

El backend iniciado dentro del entorno restringido no podía consultar PostgreSQL (`EACCES`). Se reemplazó ese proceso por `node dist/main.js` con acceso de red autorizado, en el mismo puerto 3000, sin modificar autenticación ni la base de datos. Una consulta de lectura a `User` funcionó y `POST /auth/login` con credenciales ficticias respondió HTTP 401 (`Credenciales inválidas`) en lugar de 500. Falta comprobar el ingreso con la contraseña real desde el navegador.

## Prueba de persistencia y relaciones

Desde `backend`, tras compilar:

```powershell
node src/modules/activity/validate-database.cjs
```

Crea datos propios de prueba dentro de una transacción que siempre se revierte. Comprueba que 1973 se rechaza para un animal nacido en 2025, permite el 31 de diciembre del año actual y verifica que el listado devuelve `Activity`, `Vaccination` y `VaccinationDetail` con sus enlaces correctos. No altera el esquema ni conserva datos de prueba.
