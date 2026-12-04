"""Install a single MHA Theme Park instance."""

from homeassistant import config_entries
from homeassistant.data_entry_flow import FlowResult

from .const import DOMAIN


class ThemeParkConfigFlow(config_entries.ConfigFlow, domain=DOMAIN):
    """Expose installation through Devices & services."""

    VERSION = 1

    async def async_step_user(self, user_input: dict | None = None) -> FlowResult:
        """Ask the administrator to install the frontend layer."""
        await self.async_set_unique_id(DOMAIN)
        self._abort_if_unique_id_configured()
        if user_input is not None:
            return self.async_create_entry(title="MHA Theme Park", data={})
        return self.async_show_form(step_id="user")
