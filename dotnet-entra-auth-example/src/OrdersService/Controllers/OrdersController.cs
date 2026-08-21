using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Shared.Auth;

namespace OrdersService.Controllers;

[ApiController]
[Route("api/orders")]
[Authorize]
public class OrdersController : ControllerBase
{
    [HttpGet]
    public IActionResult GetOrders()
    {
        if (!User.HasPermission("orders.read"))
        {
            return Forbid();
        }

        var tenantId = User.GetTenantId();

        return Ok(new
        {
            tenant = tenantId,
            plan = User.GetSubscriptionPlan(),
            orders = new[] { new { id = 1, product = "Widget", tenant = tenantId } },
        });
    }
}
