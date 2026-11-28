import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["node_modules/**", "web-dist/**", "data/**"] },
  {
    files: ["**/*.{ts,tsx,js,mjs}"],
    languageOptions: { parser: tseslint.parser },
  },
);
