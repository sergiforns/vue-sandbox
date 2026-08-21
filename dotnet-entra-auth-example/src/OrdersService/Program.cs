using Shared.Auth;

var builder = WebApplication.CreateBuilder(args);

// This is the entirety of the auth setup needed by a downstream
// microservice: it trusts AuthService's internal token, without knowing
// anything about Entra ID. Any new microservice reuses the exact same
// line against the same "InternalJwt" configuration section.
builder.Services.AddSharedJwtBearerAuthentication(builder.Configuration);

builder.Services.AddControllers();

var app = builder.Build();

app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();

app.Run();
