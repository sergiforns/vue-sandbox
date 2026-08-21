namespace Shared.Auth;

/// <summary>
/// Names of the custom (non Entra-native) claims embedded in the internal
/// platform token issued by AuthService and consumed by every downstream
/// microservice.
/// </summary>
public static class CustomClaimTypes
{
    public const string TenantId = "tenant_id";
    public const string Permissions = "permissions";
    public const string SubscriptionPlan = "subscription_plan";
    public const string CustomRole = "custom_role";
}
