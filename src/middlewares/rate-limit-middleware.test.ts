import express from "express";
import request from "supertest";
import { describe, expect, it } from "vitest";
import { HttpStatus, Messages } from "../utils/http-helper";
import { createRateLimiter } from "./rate-limit-middleware";

describe("createRateLimiter", () => {
	it("should allow requests up to the limit and return 429 afterwards", async () => {
		const app = express();
		app.post(
			"/limited",
			createRateLimiter({ windowMs: 60_000, limit: 2, skipInTest: false }),
			(_req, res) => {
				res.status(HttpStatus.OK).json({ ok: true });
			},
		);

		const res1 = await request(app).post("/limited");
		const res2 = await request(app).post("/limited");
		const res3 = await request(app).post("/limited");

		expect(res1.status).toBe(HttpStatus.OK);
		expect(res2.status).toBe(HttpStatus.OK);
		expect(res3.status).toBe(HttpStatus.TOO_MANY_REQUESTS);
		expect(res3.body).toEqual({ message: Messages.TOO_MANY_REQUESTS });
		expect(res3.headers.ratelimit).toBeDefined();
	});

	it("should skip rate limiting in test environment by default", async () => {
		const app = express();
		app.post(
			"/skipped",
			createRateLimiter({ windowMs: 60_000, limit: 1 }),
			(_req, res) => {
				res.status(HttpStatus.OK).json({ ok: true });
			},
		);

		const res1 = await request(app).post("/skipped");
		const res2 = await request(app).post("/skipped");

		expect(res1.status).toBe(HttpStatus.OK);
		expect(res2.status).toBe(HttpStatus.OK);
	});
});
