import { describe, expect, it } from "vitest";
import {
	generateRefreshToken,
	generateToken,
	hashToken,
	type TokenPayload,
	verifyRefreshToken,
	verifyToken,
} from "./jwt-helper";

const samplePayload: TokenPayload = {
	sub: "65f1a2b3c4d5e6f7a8b9c0d1",
	email: "ada@example.com",
	role: "ADMIN",
};

describe("generateToken / verifyToken", () => {
	it("should generate a valid JWT and decode the same payload", () => {
		const token = generateToken(samplePayload);

		// Garante que o token é um JWT válido (header.payload.signature)
		expect(token.split(".")).toHaveLength(3);

		// Garante que o conteúdo verificado bate exatamente com o payload
		expect(verifyToken(token)).toEqual(samplePayload);
	});

	it("should throw an error for an invalid or tampered token", () => {
		const validToken = generateToken(samplePayload);
		const lastChar = validToken.slice(-1);
		const tamperedToken = `${validToken.slice(0, -1)}${lastChar === "X" ? "Y" : "X"}`;

		// Garante que um token inválido ou adulterado não seja validado
		expect(() => verifyToken("invalid-token")).toThrow();
		expect(() => verifyToken(tamperedToken)).toThrow();
	});

	it("should reject a refresh token when verified as an access token", () => {
		const refreshToken = generateRefreshToken(samplePayload);

		// Garante que um refresh token não seja validado como access token
		expect(() => verifyToken(refreshToken)).toThrow();
	});
});

describe("generateRefreshToken / verifyRefreshToken", () => {
	it("should generate a valid refresh token and decode the same payload", () => {
		const refreshToken = generateRefreshToken(samplePayload);

		// Garante que o refresh token é um JWT válido (header.payload.signature)
		expect(refreshToken.split(".")).toHaveLength(3);
		// Garante que o payload decodificado bate exatamente com o original
		expect(verifyRefreshToken(refreshToken)).toEqual(samplePayload);
	});

	it("should generate unique refresh tokens even when called in the same second (jti)", () => {
		const token1 = generateRefreshToken(samplePayload);
		const token2 = generateRefreshToken(samplePayload);

		expect(token1).not.toBe(token2);
	});

	it("should reject an access token when verified as a refresh token", () => {
		const accessToken = generateToken(samplePayload);

		// Garante que um access token não seja validado como refresh token
		expect(() => verifyRefreshToken(accessToken)).toThrow();
	});
});

describe("hashToken", () => {
	it("should return a 64-character hex SHA-256 hash", () => {
		const hash = hashToken("some-refresh-token");

		// Garante que o hash é uma string hex SHA-256 de 64 caracteres
		expect(hash).toMatch(/^[0-9a-f]{64}$/);
	});

	it("should be deterministic for the same token and differ for different tokens", () => {
		const hash1 = hashToken("token-a");
		const hash2 = hashToken("token-a");
		const hash3 = hashToken("token-b");

		// Garante que o hash é determinístico para o mesmo token
		expect(hash1).toBe(hash2);
		// Garante que o hash é diferente para tokens diferentes
		expect(hash1).not.toBe(hash3);
	});
});
