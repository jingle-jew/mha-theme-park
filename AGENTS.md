# MHA Theme Park

- Keep the installation inert outside its configuration panel until a user explicitly saves or previews a setting.
- Resolve each preference from shared, dashboard shared, personal, dashboard personal, and device layers. Reset by deleting the override. Preserve zero, false and transparent values.
- The registry in the integration package defines the input contract for both Python and TypeScript. Accept only typed values. Keep private frontend hooks in the adapters and make their effects reversible.
- Every setting has one module owner. Module drafts, saves, previews and resets must not silently commit other modules. Explicit scoped suspension preserves preferences and suppresses only that module's effects; a higher-priority explicit activation can resume them.
- Presets contain explicit overrides only. Native YAML exports must distinguish faithfully mapped tokens from effects requiring MHA. Never claim unsupported chart or gauge rendering is implemented based on a demonstration preview.
- Apply each visual preference consistently to equivalent components across all Home Assistant pages. Resolve global appearance once; adapters only map it to native DOM targets. Dashboard-specific overrides remain local. Preserve inherited styles for untouched properties.
- Keep Home Assistant actions, configuration, permissions and recorded data authoritative. Use native rendering when a target or its data cannot support an effect.
- Run isolated Home Assistant tests. Record the exact versions, clients and limitations. Keep distribution and production changes subject to the owner's authorization.
