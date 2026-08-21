using System.Security.Claims;

namespace Shared.Auth;

/// <summary>
/// Convenience accessors so every microservice reads custom claims the
/// same way instead of re-typing raw claim-type strings.
/// </summary>
public static class ClaimsPrincipalExtensions
{
    public static string? GetTenantId(this ClaimsPrincipal principal) =>
        principal.FindFirstValue(CustomClaimTypes.TenantId);

    public static string? GetSubscriptionPlan(this ClaimsPrincipal principal) =>
        principal.FindFirstValue(CustomClaimTypes.SubscriptionPlan);

    public static string? GetCustomRole(this ClaimsPrincipal principal) =>
        principal.FindFirstValue(CustomClaimTypes.CustomRole);

    public static IEnumerable<string> GetPermissions(this ClaimsPrincipal principal) =>
        principal.FindAll(CustomClaimTypes.Permissions).Select(c => c.Value);

    public static bool HasPermission(this ClaimsPrincipal principal, string permission) =>
        principal.GetPermissions().Contains(permission, StringComparer.OrdinalIgnoreCase);
}
