using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Shared.Auth;

namespace InventoryService.Controllers;

[ApiController]
[Route("api/inventory")]
[Authorize]
public class InventoryController : ControllerBase
{
    [HttpGet]
    public IActionResult GetInventory()
    {
        if (!User.HasPermission("inventory.read"))
        {
            return Forbid();
        }

        var tenantId = User.GetTenantId();

        return Ok(new
        {
            tenant = tenantId,
            role = User.GetCustomRole(),
            items = new[] { new { sku = "WID-001", quantity = 42, tenant = tenantId } },
        });
    }
}
