import type { NextFunction, Request, Response } from "express";
import { describe, expect, it, vi } from "vitest";
import { HttpStatus, Messages } from "../utils/http-helper";
import { requireRole } from "./role-middleware";

// Cria um mock de Response permitindo encadeamento: res.status(...).json(...)
const createMockResponse = () => {
	const res = {
		status: vi.fn().mockReturnThis(),
		json: vi.fn().mockReturnThis(),
	};
	return res as unknown as Response;
};

describe("requireRole", () => {
	it("should return 401 when req.user is missing", () => {
		const req = {} as Request;
		const res = createMockResponse();
		const next: NextFunction = vi.fn();

		requireRole("ADMIN")(req, res, next);

		expect(res.status).toHaveBeenCalledWith(HttpStatus.UNAUTHORIZED);
		expect(res.json).toHaveBeenCalledWith({
			message: Messages.INVALID_CREDENTIALS,
		});
		expect(next).not.toHaveBeenCalled();
	});

	it("should return 403 when user role is not allowed", () => {
		const req = {
			user: {
				id: "65f1a2b3c4d5e6f7a8b9c0d1",
				email: "user@example.com",
				role: "USER",
			},
		} as Request;
		const res = createMockResponse();
		const next: NextFunction = vi.fn();

		requireRole("ADMIN")(req, res, next);

		expect(res.status).toHaveBeenCalledWith(HttpStatus.FORBIDDEN);
		expect(res.json).toHaveBeenCalledWith({
			message: Messages.FORBIDDEN,
		});
		expect(next).not.toHaveBeenCalled();
	});

	it("should call next when user role is allowed", () => {
		const req = {
			user: {
				id: "65f1a2b3c4d5e6f7a8b9c0d1",
				email: "admin@example.com",
				role: "ADMIN",
			},
		} as Request;
		const res = createMockResponse();
		const next: NextFunction = vi.fn();

		requireRole("ADMIN")(req, res, next);

		expect(next).toHaveBeenCalledOnce();
		expect(res.status).not.toHaveBeenCalled();
	});
});
