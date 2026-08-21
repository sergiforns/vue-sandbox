using System.Text;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.IdentityModel.Tokens;

namespace Shared.Auth;

public static class ServiceCollectionExtensions
{
    /// <summary>
    /// Registers <see cref="IInternalTokenService"/>. Call this only from
    /// AuthService, the single place in the platform allowed to mint
    /// internal tokens.
    /// </summary>
    public static IServiceCollection AddInternalTokenIssuer(this IServiceCollection services, IConfiguration configuration)
    {
        services.Configure<JwtOptions>(configuration.GetSection(JwtOptions.SectionName));
        services.AddSingleton<IInternalTokenService, InternalTokenService>();
        return services;
    }

    /// <summary>
    /// Registers JWT bearer authentication for the internal platform token.
    /// Every downstream microservice calls this one method — with the same
    /// "InternalJwt" configuration section as AuthService — to validate
    /// tokens identically, without any dependency on Entra ID metadata.
    /// This is what makes the token reusable across the whole platform.
    /// </summary>
    public static IServiceCollection AddSharedJwtBearerAuthentication(this IServiceCollection services, IConfiguration configuration)
    {
        var jwtSection = configuration.GetSection(JwtOptions.SectionName);
        var options = jwtSection.Get<JwtOptions>() ?? new JwtOptions();

        if (string.IsNullOrWhiteSpace(options.SigningKey))
        {
            throw new InvalidOperationException(
                $"'{JwtOptions.SectionName}:SigningKey' is not configured. " +
                "It must match the key used by AuthService to sign tokens.");
        }

        services.Configure<JwtOptions>(jwtSection);

        services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
            .AddJwtBearer(bearerOptions =>
            {
                bearerOptions.TokenValidationParameters = new TokenValidationParameters
                {
                    ValidateIssuer = true,
                    ValidIssuer = options.Issuer,
                    ValidateAudience = true,
                    ValidAudience = options.Audience,
                    ValidateLifetime = true,
                    ValidateIssuerSigningKey = true,
                    IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(options.SigningKey)),
                    ClockSkew = TimeSpan.FromSeconds(30),
                };
            });

        services.AddAuthorization();

        return services;
    }
}
