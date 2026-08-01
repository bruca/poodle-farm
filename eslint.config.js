module.exports = [
  {
    ignores: [
      ".build/**",
      "coverage/**",
      "dist/**",
      "node_modules/**",
      "playwright-report/**",
      "test-results/**",
    ],
  },
  {
    files: ["**/*.{js,mjs}"],
    languageOptions: {
      ecmaVersion: "latest",
      sourceType: "commonjs",
      globals: {
        Buffer: "readonly",
        __dirname: "readonly",
        console: "readonly",
        fetch: "readonly",
        module: "readonly",
        process: "readonly",
        require: "readonly",
        structuredClone: "readonly",
      },
    },
    rules: {
      "no-constant-condition": "error",
      "no-duplicate-imports": "error",
      "no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
      "no-useless-catch": "error",
      "prefer-const": "error",
    },
  },
  {
    files: ["public/**/*.{js,mjs}"],
    languageOptions: {
      sourceType: "module",
      globals: {
        console: "readonly",
        document: "readonly",
        fetch: "readonly",
        window: "readonly",
      },
    },
  },
  {
    files: ["vite.config.mjs"],
    languageOptions: {
      sourceType: "module",
      globals: {
        process: "readonly",
      },
    },
  },
];
