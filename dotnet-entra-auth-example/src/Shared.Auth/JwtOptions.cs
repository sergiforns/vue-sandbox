namespace Shared.Auth;

/// <summary>
/// Configuration for the internal platform token: the JWT that carries the
/// user's Entra identity plus custom claims between microservices.
/// Every service (AuthService and every downstream API) binds this same
/// section from configuration so they all agree on issuer/audience/key.
/// </summary>
public class JwtOptions
{
    public const string SectionName = "InternalJwt";

    public string Issuer { get; set; } = "https://internal-auth.platform.local";

    public string Audience { get; set; } = "platform-microservices";

    /// <summary>
    /// Shared symmetric signing key (HMAC-SHA256) for this sample.
    /// In production, replace with an RS256 key pair stored in Azure Key
    /// Vault: AuthService holds the private key, downstream services only
    /// need the public key/JWKS endpoint, and keys can be rotated without
    /// redeploying every service.
    /// </summary>
    public string SigningKey { get; set; } = string.Empty;

    public int ExpirationMinutes { get; set; } = 15;
}
