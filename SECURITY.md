# Security

myHA Theme Park is a beta Home Assistant custom integration. Please do not
post access tokens, credentials, private URLs, or unredacted logs publicly.
Report suspected vulnerabilities privately to the maintainer, using GitHub's
private vulnerability reporting if enabled.

Preferences are stored in the browser for the current HA account and origin.
The integration is not a security boundary or access-control mechanism.
Image uploads use Home Assistant's API, and remote HTTPS backgrounds are
loaded by the browser. Existing Home Assistant permissions remain in force.

Use the URL parameter `mha_safe=1` to suspend styling in the current tab
and Diagnostics to disable or reset local effects. Remove the integration
and restart HA if recovery is necessary. See [README](README.md).
