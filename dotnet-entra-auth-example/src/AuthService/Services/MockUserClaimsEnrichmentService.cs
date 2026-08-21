namespace AuthService.Services;

/// <summary>
/// In-memory stand-in for a real claims/authorization store. Replace with
/// a service that reads from your database, an internal authorization
/// API, or an Entra ID custom authentication extension response.
/// </summary>
public class MockUserClaimsEnrichmentService : IUserClaimsEnrichmentService
{
    private static readonly UserClaimsProfile DefaultProfile = new(
        TenantId: "contoso",
        SubscriptionPlan: "standard",
        CustomRole: "member",
        Permissions: new[] { "orders.read" });

    private static readonly Dictionary<string, UserClaimsProfile> ProfilesByObjectId = new()
    {
        ["11111111-1111-1111-1111-111111111111"] = new UserClaimsProfile(
            TenantId: "contoso",
            SubscriptionPlan: "enterprise",
            CustomRole: "admin",
            Permissions: new[] { "orders.read", "orders.write", "inventory.read", "inventory.write" }),
    };

    public Task<UserClaimsProfile> GetProfileAsync(string entraObjectId, CancellationToken cancellationToken = default)
    {
        var profile = ProfilesByObjectId.GetValueOrDefault(entraObjectId, DefaultProfile);
        return Task.FromResult(profile);
    }
}
