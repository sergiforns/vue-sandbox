# Ejemplo: autenticación .NET contra Microsoft Entra ID con custom claims reutilizables entre microservicios

Ejemplo autocontenido en .NET 8 que muestra cómo:

1. Autenticar a un usuario/cliente contra **Microsoft Entra ID** (Azure AD).
2. Enriquecer esa identidad con **claims personalizados** (tenant, plan, rol, permisos) que Entra ID no conoce.
3. Emitir un **token interno de plataforma** con esos claims, firmado por nuestro propio servicio.
4. Reutilizar ese mismo token, validado de forma **idéntica**, en todos los microservicios de la plataforma mediante una librería compartida.

## Por qué este patrón (token exchange)

Entra ID permite añadir claims mediante *App Roles*, *optional claims* o *custom authentication extensions*, pero esas opciones son limitadas y viven en el propio tenant de Entra. Cuando los custom claims dependen de tu dominio de negocio (tenant interno, plan de suscripción, permisos calculados, feature flags…), el patrón habitual en arquitecturas de microservicios es:

- Un único servicio (`AuthService`) es el que habla con Entra ID.
- Ese servicio valida el token de Entra, consulta tus propios datos de negocio, y **emite un nuevo JWT interno** con la identidad + los claims personalizados.
- El resto de microservicios **no conocen Entra ID en absoluto**: solo validan el token interno, usando la misma configuración y la misma librería compartida.

Esto evita que cada microservicio tenga que llamar a Microsoft Graph o mantener su propia lógica de enriquecimiento de claims, y hace que el token sea trivialmente reutilizable entre todos los servicios.

## Arquitectura

```
                     ┌─────────────────────┐
   Usuario/Cliente   │  Microsoft Entra ID  │
        │            └──────────┬───────────┘
        │  1. login (MSAL)                 │
        │◄──────────── Entra access token ─┘
        │
        │  2. POST /api/auth/exchange
        │     Authorization: Bearer <entra-token>
        ▼
 ┌───────────────┐   valida Entra token (Microsoft.Identity.Web)
 │  AuthService   │   consulta claims de negocio (tenant, plan, permisos)
 │                │   firma un nuevo JWT interno (Shared.Auth)
 └───────┬────────┘
         │  3. { access_token: <token interno>, expires_in: 900 }
         ▼
   Usuario/Cliente
         │
         │  4. Authorization: Bearer <token interno>
         │     (mismo token para cualquier microservicio)
         ▼
 ┌───────────────┐        ┌───────────────────┐
 │ OrdersService  │        │ InventoryService   │
 │ (Shared.Auth)  │        │ (Shared.Auth)       │
 └───────────────┘        └───────────────────┘
```

Todos los microservicios downstream (aquí, `OrdersService` e `InventoryService`) validan el token interno con la **misma llamada** de la librería `Shared.Auth`, sin duplicar lógica de JWT ni depender de Entra ID.

## Estructura del proyecto

```
dotnet-entra-auth-example/
  DotnetEntraAuthExample.sln
  src/
    Shared.Auth/            Librería reutilizable (referenciada por todos los servicios)
      CustomClaimTypes.cs          Nombres de los claims personalizados
      JwtOptions.cs                Configuración del token interno (issuer/audience/clave/expiración)
      InternalTokenService.cs      Emisión del token interno (solo lo usa AuthService)
      ServiceCollectionExtensions.cs  AddInternalTokenIssuer() / AddSharedJwtBearerAuthentication()
      ClaimsPrincipalExtensions.cs    Helpers: GetTenantId(), GetPermissions(), HasPermission()...

    AuthService/             Único servicio que habla con Entra ID
      Program.cs                   AddMicrosoftIdentityWebApi + AddInternalTokenIssuer
      Controllers/AuthController.cs   POST /api/auth/exchange
      Services/                    Enriquecimiento de claims (mock; sustituir por tu store real)

    OrdersService/            Microservicio downstream de ejemplo #1
      Program.cs                   AddSharedJwtBearerAuthentication (única línea de auth necesaria)
      Controllers/OrdersController.cs   GET /api/orders (requiere permiso "orders.read")

    InventoryService/         Microservicio downstream de ejemplo #2
      Program.cs                   Misma línea de auth que OrdersService — prueba de reutilización
      Controllers/InventoryController.cs  GET /api/inventory (requiere permiso "inventory.read")
```

## Configuración en Microsoft Entra ID

1. **Registra una app** para `AuthService` en el portal de Entra ID (Azure AD):
   - *App registrations → New registration*.
   - Expón una API (*Expose an API*) y define un scope, p. ej. `access_as_user`.
   - Anota `TenantId`, `ClientId` y el URI de la API (`api://<client-id>`).
2. Rellena esos valores en `src/AuthService/appsettings.json`, sección `EntraId` (o mejor, en `dotnet user-secrets` / variables de entorno / Key Vault, nunca en el appsettings versionado).
3. **Registra una app cliente** (SPA, CLI, otro backend…) que autentique usuarios con MSAL y solicite el scope `api://<auth-service-client-id>/access_as_user`. Ese es el token que se envía a `POST /api/auth/exchange`.
4. (Opcional, complementario) Si además quieres claims nativos de Entra en el propio token de Entra, puedes usar:
   - **App roles** (`Manifest → appRoles`) para roles asignados en el tenant.
   - **Optional claims** (`Token configuration`) para claims como `email`, `upn`, etc.
   - **Custom authentication extensions** (Graph `onTokenIssuanceStartListener`) para lógica más avanzada.
   Estos mecanismos son útiles pero viven en Entra y no sustituyen la necesidad de un token interno cuando los claims dependen de tu propio dominio.

## Configuración del token interno

En `src/*/appsettings.json`, sección `InternalJwt`, **la misma clave `SigningKey` debe estar configurada en `AuthService` y en todos los microservicios downstream** (es lo que permite validar el token sin llamar a Entra). En este ejemplo se usa HMAC-SHA256 por simplicidad.

Para producción:

- Usa un par de claves **RS256** (asimétrico): `AuthService` firma con la clave privada; el resto de servicios valida con la clave pública (o mejor, expón un endpoint JWKS y usa `IssuerSigningKeyResolver`), así no hace falta distribuir un secreto compartido.
- Guarda las claves en **Azure Key Vault** y monta la rotación automática.
- Mantén la expiración corta (aquí, 15 min) y haz que el cliente vuelva a llamar a `/api/auth/exchange` (o a un `/refresh`) cuando expire.
- Considera un `jti` + lista de revocación en caché distribuida si necesitas poder invalidar tokens antes de su expiración.

## Cómo probarlo (flujo end-to-end)

```bash
# 1. El cliente obtiene un token de Entra ID vía MSAL (fuera del alcance de este ejemplo)
ENTRA_TOKEN="<token obtenido con MSAL>"

# 2. Intercambiarlo por el token interno de plataforma
curl -X POST https://localhost:5001/api/auth/exchange \
  -H "Authorization: Bearer $ENTRA_TOKEN"
# => { "access_token": "<jwt interno>", "token_type": "Bearer", "expires_in": 900 }

# 3. Usar el token interno contra CUALQUIER microservicio
curl https://localhost:5002/api/orders \
  -H "Authorization: Bearer <jwt interno>"

curl https://localhost:5003/api/inventory \
  -H "Authorization: Bearer <jwt interno>"
```

## Añadir un nuevo microservicio a la plataforma

Solo hacen falta tres pasos, sin tocar `AuthService` ni Entra ID:

1. Referencia el proyecto `Shared.Auth` desde el `.csproj` del nuevo servicio.
2. En `Program.cs`: `builder.Services.AddSharedJwtBearerAuthentication(builder.Configuration);`
3. Copia la sección `InternalJwt` en su `appsettings.json` (mismo issuer/audience/clave que el resto).

A partir de ahí, `[Authorize]` y los helpers de `ClaimsPrincipalExtensions` (`User.GetTenantId()`, `User.HasPermission(...)`, etc.) funcionan igual que en `OrdersService` e `InventoryService`.

## Notas de producción

- Sustituye `MockUserClaimsEnrichmentService` por tu fuente real de datos (base de datos de tenants, servicio de autorización, etc.).
- Considera cachear el resultado del enriquecimiento de claims para no golpear tu store en cada `exchange`.
- Aplica rate limiting / mTLS entre microservicios además de la validación de JWT.
- Registra auditoría de emisión de tokens en `AuthService` (quién, cuándo, con qué claims).
