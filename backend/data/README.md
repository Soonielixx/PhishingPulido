# backend/data/

Aquí se crea automáticamente `connectly.db` (SQLite) al arrancar el servidor
por primera vez. El esquema proviene de `../../database/schema.sql` y los datos
de referencia de `../../database/seed.sql`.

- El archivo `.db` está excluido de Git (`.gitignore`).
- Para vaciar los eventos: `npm run db:reset -- --yes`.
- Para datos sintéticos de demostración: `npm run db:seed`.
