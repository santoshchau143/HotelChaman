import { defineConfig, globalIgnores } from "eslint/config"
import next from "eslint-config-next/core-web-vitals"
export default defineConfig([...next, globalIgnores([".next/**", ".next-e2e/**", "playwright-report/**", "test-results/**", ".netlify/**"])])
