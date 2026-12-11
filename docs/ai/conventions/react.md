# React

1. Compose with `children` and variants, not boolean layout flags.
2. Derive values during render. Do not copy props or derived values into state.
3. Clean up every effect.
4. Throw from a `use*` hook when its context is null.
5. Use an error boundary per page.
