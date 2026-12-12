# Verificación del acceso sin detalles de equipo

El renderer registró un `403` de SOFIA con código `42501` en
`organization_teams` después de autenticar al usuario. El flujo anterior
cerraba la sesión por ese fallo de lectura.

- La suite nueva reprodujo cuatro fallos antes del ajuste. El rechazo de
  permisos afectaba al acceso por contraseña y al federado. Un fallo de
  transporte también cerraba la sesión y una membresía suspendida provocaba
  una consulta de equipo innecesaria.
- Las ocho suites dirigidas de autenticación pasaron 98 pruebas después del
  ajuste. Cubren el rechazo de permisos, el fallo de transporte, los equipos
  accesibles, las cuentas sin equipo y el rechazo de membresías suspendidas o
  no verificables. [Suite de regresión](../../../../src/__tests__/services/sofia-auth-team-access.test.ts).
- El servidor Vite en ejecución respondió HTTP 200 al solicitar el módulo de
  perfil actualizado y sirvió el código con la recuperación ante fallos de equipos.
- `npm run verify:pr` completó la compuerta global. Vitest informó 8,038 casos
  aprobados y 5 omitidos en 693 archivos. También pasaron 71 contratos
  de herramientas y 33 de Python 3.12.11, además de tipos, lint, cobertura y
  validaciones documentales.

Las pruebas usan datos simulados de SOFIA. El cambio conserva el identificador
del equipo en la membresía y deja vacío el contexto de equipos si su lectura
falla. No requiere migraciones ni modificar permisos de Supabase.
