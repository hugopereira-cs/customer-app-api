import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { describe, expect, it, vi } from "vitest";
import { HttpStatus, Messages } from "../utils/http-helper";
import { generateToken, type TokenPayload } from "../utils/jwt-helper";
import { authMiddleware } from "./auth-middleware";

// Cria um mock de Response permitindo encadeamento: res.status(...).json(...)
const createMockResponse = () => {
	const res = {
		status: vi.fn().mockReturnThis(),
		json: vi.fn().mockReturnThis(),
	};
	return res as unknown as Response;
};

const samplePayload: TokenPayload = {
	sub: "65f1a2b3c4d5e6f7a8b9c0d1",
	email: "ada@example.com",
	role: "USER",
};

describe("authMiddleware", () => {
	it("should return 401 when Authorization header is missing", () => {
		const req = { headers: {} } as Request;
		const res = createMockResponse();
		const next: NextFunction = vi.fn();

		authMiddleware(req, res, next);

		expect(res.status).toHaveBeenCalledWith(HttpStatus.UNAUTHORIZED);
		expect(res.json).toHaveBeenCalledWith({
			message: Messages.TOKEN_MISSING,
		});
		expect(next).not.toHaveBeenCalled();
	});

	it("should return 401 when Authorization header does not follow Bearer scheme", () => {
		const req = {
			headers: { authorization: "Basic 123456" },
		} as Request;
		const res = createMockResponse();
		const next: NextFunction = vi.fn();

		authMiddleware(req, res, next);

		expect(res.status).toHaveBeenCalledWith(HttpStatus.UNAUTHORIZED);
		expect(res.json).toHaveBeenCalledWith({
			message: Messages.TOKEN_INVALID,
		});
		expect(next).not.toHaveBeenCalled();
	});

	it("should return 401 when token is invalid", () => {
		const req = {
			headers: { authorization: "Bearer invalid-token" },
		} as Request;
		const res = createMockResponse();
		const next: NextFunction = vi.fn();

		authMiddleware(req, res, next);

		expect(res.status).toHaveBeenCalledWith(HttpStatus.UNAUTHORIZED);
		expect(res.json).toHaveBeenCalledWith({
			message: Messages.TOKEN_INVALID,
		});
		expect(next).not.toHaveBeenCalled();
	});

	it("should return 401 with TOKEN_EXPIRED when token is expired", () => {
		// Gera um token já expirado (expiresIn: -1s) para disparar TokenExpiredError sem precisar esperar
		const expiredToken = jwt.sign(
			samplePayload,
			process.env.JWT_SECRET as string,
			{ expiresIn: -1 },
		);
		const req = {
			headers: { authorization: `Bearer ${expiredToken}` },
		} as Request;
		const res = createMockResponse();
		const next: NextFunction = vi.fn();

		authMiddleware(req, res, next);

		expect(res.status).toHaveBeenCalledWith(HttpStatus.UNAUTHORIZED);
		expect(res.json).toHaveBeenCalledWith({
			message: Messages.TOKEN_EXPIRED,
		});
		expect(next).not.toHaveBeenCalled();
	});

	it("should attach req.user and call next when token is valid", () => {
		const validToken = generateToken(samplePayload);
		const req = {
			headers: { authorization: `Bearer ${validToken}` },
		} as Request;
		const res = createMockResponse();
		const next: NextFunction = vi.fn();

		authMiddleware(req, res, next);

		expect(req.user).toEqual({
			id: samplePayload.sub,
			email: samplePayload.email,
			role: samplePayload.role,
		});
		expect(next).toHaveBeenCalledOnce();
		expect(res.status).not.toHaveBeenCalled();
	});
});
