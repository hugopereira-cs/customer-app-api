import { defineConfig } from "vitest/config";

export default defineConfig({
	test: {
		environment: "node",
		env: {
			JWT_SECRET: "test-jwt-secret-key",
			JWT_EXPIRES_IN: "15m",
			JWT_REFRESH_SECRET: "test-jwt-refresh-secret-key",
			JWT_REFRESH_EXPIRES_IN: "7d",
		},
	},
});
