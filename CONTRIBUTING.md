# Contributing

Thanks for helping improve MHA Theme Park! Keep the original Home Assistant
interface and commands authoritative. Prefer small, reversible adapters to
replacement components.

## Development

Use Node.js 22.12+, Python 3 and a Docker or Podman engine.

```sh
npm ci
npm run check
npm test
npm run package
```

See [testing](docs/testing.md) for the loopback-only HA laboratory. Never run
tests against a real household. Include the HA/frontend version, browser,
reproduction steps and expected behavior in bug reports. Scrub authentication
tokens, private URLs, entity identifiers and personal information.

For visual changes, include desktop and mobile screenshots, restore behavior
when a module is suspended, and reduced-motion/keyboard checks where relevant.
Do not claim compatibility based on a mockup alone. Keep French and English
documentation consistent.

Contributions to this repository are under the [MIT license](LICENSE).
