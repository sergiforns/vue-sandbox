using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Text;
using Microsoft.Extensions.Options;
using Microsoft.IdentityModel.Tokens;

namespace Shared.Auth;

public interface IInternalTokenService
{
    /// <summary>
    /// Issues a signed platform token carrying the given claims. Only
    /// AuthService calls this — downstream microservices only ever
    /// validate tokens (see <see cref="ServiceCollectionExtensions.AddSharedJwtBearerAuthentication"/>).
    /// </summary>
    string IssueToken(IEnumerable<Claim> claims);
}

public class InternalTokenService : IInternalTokenService
{
    private readonly JwtOptions _options;

    public InternalTokenService(IOptions<JwtOptions> options)
    {
        _options = options.Value;
    }

    public string IssueToken(IEnumerable<Claim> claims)
    {
        if (string.IsNullOrWhiteSpace(_options.SigningKey))
        {
            throw new InvalidOperationException(
                $"'{JwtOptions.SectionName}:SigningKey' is not configured. " +
                "Set it via configuration/Key Vault before issuing tokens.");
        }

        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_options.SigningKey));
        var credentials = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);

        var now = DateTime.UtcNow;
        var token = new JwtSecurityToken(
            issuer: _options.Issuer,
            audience: _options.Audience,
            claims: claims,
            notBefore: now,
            expires: now.AddMinutes(_options.ExpirationMinutes),
            signingCredentials: credentials);

        return new JwtSecurityTokenHandler().WriteToken(token);
    }
}
