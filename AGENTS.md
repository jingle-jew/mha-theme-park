# myHA Theme Park

- Preserve native Home Assistant rendering until the user explicitly activates a module or saves a setting. No dashboard rewrite or replacement.
- Preferences are per browser, origin and HA account (local v2 storage); the legacy server store is read-only migration input. Do not reintroduce server scopes or dashboard trial sessions. Preserve false, zero and transparent values.
- The shared JSON registry defines typed preferences and intrinsic surfaces. Keep effects reversible, internal HA hooks in adapters, and untouched properties inherited from HA.
- Each setting has one module owner. Suspension preserves overrides; resets remove only the selected overrides. Local module changes must not silently commit other drafts.
- Contextual demos use demonstration values only. Exports contain sparse saved overrides; YAML must distinguish faithful native tokens from MHA-specific effects.
- Native actions, permissions, data and Recorder remain authoritative. Use native fallback for unsupported targets. Respect reduced motion, keyboard interaction and responsive layout.
- Develop and validate against the latest stable Home Assistant release; verify the current release before deployment.
- Test changes against project-owned loopback-only HA laboratories, never production. Record versions, test results and limitations. Do not publish or deploy without owner authorization.
- Public branding is myHA Theme Park; in Home Assistant the integration and sidebar label are Theme Park. Keep technical identifiers stable.
- Keep experimental gauges unavailable on the public line; `dev` enables them in `frontend/src/modules/availability.ts`. Preserve existing gauge preferences, native fallback, and tests on both lines. Never enable the public flag by merging `dev` wholesale.
