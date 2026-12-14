import type { NextFunction, Request, Response } from "express";
import { describe, expect, it, vi } from "vitest";
import { z } from "zod";
import { HttpStatus } from "../utils/http-helper";
import { validateBody, validateParams } from "./validate-middleware";

const createMockResponse = () => {
	const res = {
		status: vi.fn().mockReturnThis(),
		json: vi.fn().mockReturnThis(),
	};
	return res as unknown as Response;
};

describe("validateBody", () => {
	const schema = z.object({
		name: z.string().trim().min(1, "Name is required"),
	});

	it("should sanitize req.body, strip unknown fields, and call next when valid", () => {
		const req = {
			body: { name: "  Ada  ", role: "ADMIN" },
		} as Request;
		const res = createMockResponse();
		const next: NextFunction = vi.fn();

		validateBody(schema)(req, res, next);

		expect(req.body).toEqual({ name: "Ada" });
		expect(next).toHaveBeenCalledOnce();
		expect(res.status).not.toHaveBeenCalled();
	});

	it("should return 400 with formatted field errors when invalid", () => {
		const req = { body: { name: "   " } } as Request;
		const res = createMockResponse();
		const next: NextFunction = vi.fn();

		validateBody(schema)(req, res, next);

		expect(res.status).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);
		expect(res.json).toHaveBeenCalledWith({
			message: "Name is required",
			errors: [{ field: "name", message: "Name is required" }],
		});
		expect(next).not.toHaveBeenCalled();
	});
});

describe("validateParams", () => {
	const paramSchema = z.object({
		id: z.string().regex(/^[0-9a-fA-F]{24}$/, "Invalid ID"),
	});

	it("should call next when params match schema", () => {
		const req = {
			params: { id: "65f1a2b3c4d5e6f7a8b9c0d1" },
		} as unknown as Request;
		const res = createMockResponse();
		const next: NextFunction = vi.fn();

		validateParams(paramSchema)(req, res, next);

		expect(next).toHaveBeenCalledOnce();
		expect(res.status).not.toHaveBeenCalled();
	});

	it("should return 400 when params fail schema validation", () => {
		const req = { params: { id: "123" } } as unknown as Request;
		const res = createMockResponse();
		const next: NextFunction = vi.fn();

		validateParams(paramSchema)(req, res, next);

		expect(res.status).toHaveBeenCalledWith(HttpStatus.BAD_REQUEST);
		expect(res.json).toHaveBeenCalledWith({
			message: "Invalid ID",
			errors: [{ field: "id", message: "Invalid ID" }],
		});
		expect(next).not.toHaveBeenCalled();
	});
});
