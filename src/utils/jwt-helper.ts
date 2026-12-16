import crypto from "node:crypto";
import type { Role } from "@prisma/client";
import jwt, { type SignOptions } from "jsonwebtoken";

export interface TokenPayload {
	sub: string;
	email: string;
	role: Role;
}

// Pega o JWT_SECRET do ambiente
const getJwtSecret = (): string => {
	const secret = process.env.JWT_SECRET;
	if (!secret) {
		throw new Error("JWT_SECRET environment variable is not defined");
	}
	return secret;
};

// Pega o JWT_REFRESH_SECRET do ambiente
const getJwtRefreshSecret = (): string => {
	const secret = process.env.JWT_REFRESH_SECRET;
	if (!secret) {
		throw new Error("JWT_REFRESH_SECRET environment variable is not defined");
	}
	return secret;
};

// Função interna para validar o decoded
const parseTokenPayload = (decoded: string | jwt.JwtPayload): TokenPayload => {
	if (
		typeof decoded === "object" &&
		decoded !== null &&
		typeof decoded.sub === "string" &&
		typeof decoded.email === "string" &&
		(decoded.role === "USER" || decoded.role === "ADMIN")
	) {
		return {
			sub: decoded.sub,
			email: decoded.email,
			role: decoded.role,
		};
	}
	throw new Error("Invalid token payload");
};

// Gera o access token
export const generateToken = (payload: TokenPayload): string => {
	const token = jwt.sign(payload, getJwtSecret(), {
		expiresIn: (process.env.JWT_EXPIRES_IN ||
			"15m") as SignOptions["expiresIn"],
	});

	if (!token) {
		throw new Error("Failed to generate token");
	}
	return token;
};

// Verifica o access token e retorna o payload
export const verifyToken = (token: string): TokenPayload => {
	const decoded = jwt.verify(token, getJwtSecret());
	return parseTokenPayload(decoded);
};

// Gera o refresh token (com jti único para garantir rotação mesmo dentro do mesmo segundo)
export const generateRefreshToken = (payload: TokenPayload): string => {
	const token = jwt.sign(payload, getJwtRefreshSecret(), {
		expiresIn: (process.env.JWT_REFRESH_EXPIRES_IN ||
			"7d") as SignOptions["expiresIn"],
		jwtid: crypto.randomUUID(),
	});

	if (!token) {
		throw new Error("Failed to generate refresh token");
	}
	return token;
};

// Verifica o refresh token e retorna o payload
export const verifyRefreshToken = (token: string): TokenPayload => {
	const decoded = jwt.verify(token, getJwtRefreshSecret());
	return parseTokenPayload(decoded);
};

// Gera o hash SHA-256 de um token para armazenamento seguro no banco
export const hashToken = (token: string): string => {
	return crypto.createHash("sha256").update(token).digest("hex");
};
