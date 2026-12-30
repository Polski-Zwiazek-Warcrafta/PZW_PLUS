# PZW+ project conventions

- Write tests in English. Every test title must begin with the exact lowercase words `it should`, e.g. `it('it should reject a duplicate entry', ...)`. Assertions on Polish UI strings should use the actual displayed copy.
- Run `npm run check` from the repository root before handing off changes.
- Keep database credentials on the server. Never print or commit .env values. Unit tests must not use the hosted database.
- Use npm run format before committing. Use semicolons, a 100-character print width, one blank line between functions and a final newline.
