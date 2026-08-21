using AuthService.Services;
using Microsoft.Identity.Web;
using Shared.Auth;

var builder = WebApplication.CreateBuilder(args);

// Validates the caller's Microsoft Entra ID access token against THIS
// service's app registration (see appsettings.json "EntraId" section).
// This is the only place in the platform that talks to Entra directly.
builder.Services
    .AddAuthentication(Microsoft.Identity.Web.Constants.Bearer)
    .AddMicrosoftIdentityWebApi(builder.Configuration.GetSection("EntraId"));

builder.Services.AddAuthorization();

// Registers IInternalTokenService (Shared.Auth) so this service can mint
// the internal platform token consumed by every downstream microservice.
builder.Services.AddInternalTokenIssuer(builder.Configuration);

// Looks up per-user custom claims (tenant, plan, roles, permissions).
// Swap MockUserClaimsEnrichmentService for a real implementation backed
// by your user/tenant store.
builder.Services.AddSingleton<IUserClaimsEnrichmentService, MockUserClaimsEnrichmentService>();

builder.Services.AddControllers();

var app = builder.Build();

app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();

app.Run();
