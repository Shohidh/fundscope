# Fundscope workspace instructions

- Keep strict TypeScript enabled and maintain the modular separation across API services, data types, state, utilities, reusable components and pages.
- Use documented public data only. Never make up financial values; display unavailable fields as unavailable and distinguish provider-reported data from locally calculated values.
- Mutual fund holdings are disclosure snapshots, not daily data. Preserve each provider's as-of date and source.
- Do not expose secrets in browser environment variables. Persist only user portfolio configuration and transaction entries locally.
- Validate changes with `npm run build`.
