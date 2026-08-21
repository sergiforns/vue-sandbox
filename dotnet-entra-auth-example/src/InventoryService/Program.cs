using Shared.Auth;

var builder = WebApplication.CreateBuilder(args);

// Same call as OrdersService/Program.cs — proof that the internal token
// and its validation logic are reused as-is across microservices.
builder.Services.AddSharedJwtBearerAuthentication(builder.Configuration);

builder.Services.AddControllers();

var app = builder.Build();

app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();

app.Run();
