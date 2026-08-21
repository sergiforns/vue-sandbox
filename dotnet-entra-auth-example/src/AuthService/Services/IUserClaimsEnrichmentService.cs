namespace AuthService.Services;

/// <summary>
/// Custom claims to attach to the internal platform token, looked up by
/// the caller's Entra object id (oid). This is where you plug in your own
/// data source: a tenants table, a subscriptions/billing service, an
/// authorization service, etc.
/// </summary>
public record UserClaimsProfile(
    string TenantId,
    string SubscriptionPlan,
    string CustomRole,
    IReadOnlyList<string> Permissions);

public interface IUserClaimsEnrichmentService
{
    Task<UserClaimsProfile> GetProfileAsync(string entraObjectId, CancellationToken cancellationToken = default);
}
