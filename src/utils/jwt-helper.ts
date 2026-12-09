import type { Role } from "@prisma/client";
import jwt, { type SignOptions } from "jsonwebtoken";

export interface TokenPayload {
	sub: string;
	email: string;
	role: Role;
}

// Pega o JWT_SECRET do ambiente
function getJwtSecret(): string {
	const secret = process.env.JWT_SECRET;
	if (!secret) {
		throw new Error("JWT_SECRET environment variable is not defined");
	}
	return secret;
}

// Gera o token
export function generateToken(payload: TokenPayload): string {
	const token = jwt.sign(payload, getJwtSecret(), {
		expiresIn: (process.env.JWT_EXPIRES_IN || "1h") as SignOptions["expiresIn"],
	});

	if (!token) {
		throw new Error("Failed to generate token");
	}
	return token;
}

// Verifica o token e retorna o payload
export function verifyToken(token: string): TokenPayload {
	const decoded = jwt.verify(token, getJwtSecret());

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
}
