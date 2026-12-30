# PZW+ project conventions

- Write tests in English. Every test title must begin with the exact lowercase words `it should`, e.g. `it('it should reject a duplicate entry', ...)`. Assertions on Polish UI strings should use the actual displayed copy.
- Run `npm run check` from the repository root before handing off changes.
- Keep database credentials on the server. Never print or commit .env values. Unit tests must not use the hosted database.
- Use npm run format before committing. Use semicolons, a 100-character print width, one blank line between functions and a final newline.

## Testing requirements

- Every new or changed behavior must have automated tests in the same change. Cover frontend, backend, shared code, integrations and data validation. Add regression tests for bug fixes.
- Test each Vue component directly, including presentational components. Verify its observable contract as applicable (props, slots, events, v-model, accessibility, disabled, busy, error and empty states). Test pages, layouts, navigation and interactions in integration tests as well.
- Include success, failure and boundary cases. Check responsive UI changes in a browser. Use isolated fixtures and mocks for external services.
- Before marking work complete, run npm run check and report anything untested or blocked.

## Test file layout

- Apply the same structure in frontend, backend and shared. Mirror each source path under tests and replace its extension with .test.ts. Preserve folder names, capitalization and index filenames.
- Give every .ts and .vue source file its own test file. Keep all cases for a source file together. Do not group different units into one test file. Put integration scenarios with the entry point responsible for the behavior.
- Move the matching tests when moving a source file. Examples include frontend/tests/components/base/BaseButton.test.ts, backend/tests/modules/health/router.test.ts and shared/tests/index.test.ts.
