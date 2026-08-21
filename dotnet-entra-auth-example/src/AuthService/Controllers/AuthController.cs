using System.Security.Claims;
using AuthService.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Shared.Auth;

namespace AuthService.Controllers;

[ApiController]
[Route("api/auth")]
public class AuthController : ControllerBase
{
    private readonly IInternalTokenService _tokenService;
    private readonly IUserClaimsEnrichmentService _enrichmentService;

    public AuthController(IInternalTokenService tokenService, IUserClaimsEnrichmentService enrichmentService)
    {
        _tokenService = tokenService;
        _enrichmentService = enrichmentService;
    }

    /// <summary>
    /// Token exchange endpoint. The caller authenticates with Microsoft
    /// Entra ID first (MSAL, authorization code / device code flow) and
    /// sends the resulting Entra access token here as a bearer token.
    /// [Authorize] below makes ASP.NET Core validate that Entra token
    /// (via AddMicrosoftIdentityWebApi in Program.cs) before this method
    /// runs. On success, this returns a new internal platform token
    /// enriched with custom claims, reusable as-is against every
    /// downstream microservice.
    /// </summary>
    [Authorize]
    [HttpPost("exchange")]
    public async Task<IActionResult> Exchange(CancellationToken cancellationToken)
    {
        var objectId = User.FindFirstValue("oid") ?? User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (string.IsNullOrEmpty(objectId))
        {
            return Unauthorized();
        }

        var name = User.FindFirstValue("name") ?? User.Identity?.Name ?? string.Empty;
        var email = User.FindFirstValue("preferred_username") ?? User.FindFirstValue(ClaimTypes.Email) ?? string.Empty;

        var profile = await _enrichmentService.GetProfileAsync(objectId, cancellationToken);

        var claims = new List<Claim>
        {
            new(ClaimTypes.NameIdentifier, objectId),
            new("name", name),
            new(ClaimTypes.Email, email),
            new(CustomClaimTypes.TenantId, profile.TenantId),
            new(CustomClaimTypes.SubscriptionPlan, profile.SubscriptionPlan),
            new(CustomClaimTypes.CustomRole, profile.CustomRole),
        };
        claims.AddRange(profile.Permissions.Select(permission => new Claim(CustomClaimTypes.Permissions, permission)));

        var token = _tokenService.IssueToken(claims);

        return Ok(new
        {
            access_token = token,
            token_type = "Bearer",
            expires_in = 900,
        });
    }
}
