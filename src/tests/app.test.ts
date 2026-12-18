import request from "supertest";
import { describe, expect, it } from "vitest";
import createApp from "../app";
import { HttpStatus } from "../utils/http-helper";

const app = createApp();

describe("App healthcheck and security headers", () => {
	it("should return 200 on GET /health with ok status and security headers from helmet", async () => {
		const res = await request(app).get("/health");

		expect(res.status).toBe(HttpStatus.OK);
		expect(res.body.status).toBe("ok");
		expect(res.body.timestamp).toBeTypeOf("string");

		// Confirma headers de segurança adicionados pelo helmet
		expect(res.headers["x-content-type-options"]).toBe("nosniff");
		expect(res.headers["x-powered-by"]).toBeUndefined();
	});
});
