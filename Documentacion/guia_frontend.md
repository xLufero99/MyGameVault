# Guía de integración del frontend

Esta guía describe cómo consumir la API actual de MyGameVault desde React/Vite.

## Configuración

En `Frontend/.env`:

```env
VITE_API_URL=http://localhost:8000
```

En producción:

```env
VITE_API_URL=https://mygamevault-production-dde60794.up.railway.app
```

La URL debe ir sin `/health` y sin barra final. Después de modificarla hay que reiniciar Vite (`npm run dev`).

El frontend debe llamar las rutas así:

```js
const API_URL = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '')

export async function apiFetch(path, options = {}) {
  const token = localStorage.getItem('access_token')
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers ?? {}),
    },
  })

  if (!response.ok) {
    const error = await response.json().catch(() => ({}))
    throw new Error(error.detail ?? `Error HTTP: ${response.status}`)
  }

  return response.status === 204 ? null : response.json()
}
```

## Autenticación

### Registrar usuario

```http
POST /api/auth/register
```

```json
{
  "email": "ana@example.com",
  "username": "ana",
  "password": "una-clave-segura"
}
```

Requisitos: username de 3–30 caracteres y contraseña de 8–128 caracteres.

### Iniciar sesión

```http
POST /api/auth/login
```

```json
{
  "identifier": "ana@example.com",
  "password": "una-clave-segura"
}
```

`identifier` puede ser email o username. Guardar `access_token` y enviarlo en las rutas protegidas:

```http
Authorization: Bearer <access_token>
```

La respuesta incluye `token_type`, `expires_in` y `user`.

### Usuario actual

```http
GET /api/auth/me
```

Requiere JWT.

## Catálogo

El catálogo usa un flujo híbrido: RAWG permite descubrir cualquier juego y sus imágenes y rating externo se consultan bajo demanda. Cuando un usuario reseña, puntúa o añade un juego no importado, el backend lo crea en el catálogo interno y conserva su `external_id`.

### Listar juegos

```http
GET /api/games?page=1&size=20&search=zelda&genre_id=<uuid>&platform_id=<uuid>&year=2023&sort=title&descending=false
```

Todos los parámetros son opcionales. `size` admite entre 1 y 50. `sort` puede ser `title`, `year` o `rating`.

Respuesta:

```json
{
  "items": [],
  "total": 0,
  "page": 1,
  "size": 20,
  "pages": 0
}
```

Cada juego incluye `platform`, `genres` y `average_rating`.

### Descubrimiento RAWG

```http
GET /api/games/discover?search=zelda&page=1&size=40&genre=RPG&platform=PC&year=2023
GET /api/games/discover/{external_id}
```

El rating externo de RAWG se muestra separado del rating de la comunidad MyGameVault.

## Perfiles y estadísticas

```http
GET /api/users/{user_id}
GET /api/users/{user_id}/stats
PATCH /api/users/me
DELETE /api/users/me
```

`PATCH /api/users/me` requiere JWT:

```json
{
  "avatar_url": "https://...",
  "bio": "Me gustan los RPG",
  "profile_visibility": "public"
}
```

Valores de privacidad: `public` y `private`. Un perfil privado limita los datos para visitantes; sus estadísticas solo las puede consultar el propietario autenticado.

Las estadísticas tienen esta forma:

```json
{
  "library_count": 0,
  "completed_count": 0,
  "favorite_count": 0,
  "ratings_count": 0,
  "reviews_count": 0
}
```

`DELETE /api/users/me` hace soft delete. Tras eliminar la cuenta, el login deja de funcionar.

## Biblioteca personal

Todas estas rutas requieren JWT:

```http
GET /api/lists
POST /api/lists
PATCH /api/lists/{entry_id}
DELETE /api/lists/{entry_id}
```

Estados válidos: `playing`, `completed`, `on_hold`, `dropped`, `plan_to_play`.

Crear entrada:

```json
{
  "game_id": "<uuid>",
  "status": "plan_to_play",
  "favorite": false,
  "start_date": null,
  "end_date": null
}
```

También puede enviarse `external_id` en lugar de `game_id`; si no existe, el backend importa el juego y usa su UUID interno.

Un usuario no puede añadir dos veces el mismo juego. `end_date` no puede ser anterior a `start_date`.

## Ratings

Crear o actualizar el rating propio:

```http
POST /api/ratings
```

```json
{
  "game_id": "<uuid>",
  "external_id": 3498,
  "value": 8
}
```

`value` debe estar entre 1 y 10. El mismo usuario puede actualizar su rating, pero no crear duplicados.

Promedio público:

```http
GET /api/ratings/games/{game_id}/summary
```

```json
{
  "game_id": "<uuid>",
  "average": 8.5,
  "count": 12
}
```

## Reseñas

```http
GET /api/reviews/games/{game_id}
POST /api/reviews
PATCH /api/reviews/{review_id}
DELETE /api/reviews/{review_id}
```

El listado es público. Crear, editar y eliminar requieren JWT; editar o eliminar una reseña ajena devuelve `404`.

Crear:

```json
{
  "game_id": "<uuid>",
  "external_id": 3498,
  "content": "Una reseña de entre 1 y 5000 caracteres."
}
```

Eliminar una reseña es soft delete y deja de aparecer en el listado público.

## Administración del catálogo

Estas rutas requieren un JWT cuyo usuario tenga rol `admin`:

```http
POST   /api/admin/games
PATCH  /api/admin/games/{game_id}
DELETE /api/admin/games/{game_id}
POST   /api/admin/genres
POST   /api/admin/platforms
POST   /api/admin/games/import/{external_id}
```

Crear juego:

```json
{
  "title": "Mi juego",
  "year": 2024,
  "synopsis": "Descripción opcional",
  "developer": "Estudio",
  "platform_id": "<uuid>",
  "external_id": null,
  "genre_ids": ["<uuid>"]
}
```

Un juego necesita al menos un género. Un usuario normal recibe `403` al usar estas rutas.

## Errores y estados comunes

- `400`: petición mal formada.
- `401`: falta el token, es inválido o expiró.
- `403`: el usuario no tiene permisos o el perfil es privado.
- `404`: recurso inexistente o no pertenece al usuario autenticado.
- `409`: duplicado, por ejemplo email, juego en biblioteca o reseña existente.
- `422`: validación de campos fallida; FastAPI devuelve los detalles en `detail`.

## Desarrollo y pruebas

- Swagger interactivo: `/docs`.
- ReDoc: `/redoc`.
- Esquema OpenAPI: `/openapi.json`.
- Health check: `/health`.

El frontend debe mostrar estados de carga, errores y respuestas vacías. Para rutas protegidas, si se recibe `401`, limpiar el token y redirigir a `/login`; si se recibe `403`, mostrar un mensaje de permisos o privacidad.
