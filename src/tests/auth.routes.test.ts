import type { Role } from "@prisma/client";
import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import createApp from "../app";
import * as UserRepository from "../repositories/users-repository";
import { HttpStatus, Messages } from "../utils/http-helper";

// Mock da camada de repositório de usuários (simulado em memória por teste)
vi.mock("../repositories/users-repository", () => ({
	findUserByEmail: vi.fn(),
	findUserById: vi.fn(),
	insertUser: vi.fn(),
	updateRefreshTokenHash: vi.fn(),
}));

interface FakeUser {
	id: string;
	name: string;
	email: string;
	password: string;
	role: Role;
	refreshTokenHash: string | null;
	created_at: Date | null;
	updated_at: Date | null;
}

const app = createApp();
let fakeUsers: FakeUser[] = [];

beforeEach(() => {
	vi.clearAllMocks();
	fakeUsers = [];

	vi.mocked(UserRepository.findUserByEmail).mockImplementation(
		async (email) => fakeUsers.find((user) => user.email === email) ?? null,
	);

	vi.mocked(UserRepository.findUserById).mockImplementation(
		async (id) => fakeUsers.find((user) => user.id === id) ?? null,
	);

	vi.mocked(UserRepository.insertUser).mockImplementation(async (data) => {
		const now = new Date();
		const newUser: FakeUser = {
			id: `65f1a2b3c4d5e6f7a8b9c0${String(fakeUsers.length + 1).padStart(2, "0")}`,
			name: data.name,
			email: data.email,
			password: data.password,
			role: data.role ?? "USER",
			refreshTokenHash: data.refreshTokenHash ?? null,
			created_at: now,
			updated_at: now,
		};
		fakeUsers.push(newUser);
		return newUser;
	});

	vi.mocked(UserRepository.updateRefreshTokenHash).mockImplementation(
		async (id, refreshTokenHash) => {
			const user = fakeUsers.find((item) => item.id === id);
			if (!user) {
				throw new Error("User not found");
			}
			user.refreshTokenHash = refreshTokenHash;
			return user;
		},
	);
});

describe("Auth routes (/api/auth)", () => {
	describe("POST /api/auth/register", () => {
		it("should register a user with hashed password, default USER role, and never expose password", async () => {
			const res = await request(app).post("/api/auth/register").send({
				name: "  Ada Lovelace  ",
				email: "  ADA@Example.com  ",
				password: "strongpassword",
				role: "ADMIN", // Deve ser ignorado para evitar escalonamento de privilégio
			});

			expect(res.status).toBe(HttpStatus.CREATED);
			expect(res.body).toMatchObject({
				name: "Ada Lovelace",
				email: "ada@example.com",
				role: "USER",
			});
			expect(res.body.password).toBeUndefined();

			// Garante que no "banco" a senha foi salva em hash bcrypt, não em texto puro
			expect(fakeUsers).toHaveLength(1);
			expect(fakeUsers[0].password).not.toBe("strongpassword");
			expect(fakeUsers[0].password).toMatch(/^\$2[ab]\$/);
		});

		it("should return 409 when registering an email that already exists", async () => {
			await request(app).post("/api/auth/register").send({
				name: "Ada Lovelace",
				email: "ada@example.com",
				password: "strongpassword",
			});

			const res = await request(app).post("/api/auth/register").send({
				name: "Another Ada",
				email: "ada@example.com",
				password: "otherpassword",
			});

			expect(res.status).toBe(HttpStatus.CONFLICT);
			expect(res.body).toEqual({ message: Messages.EMAIL_ALREADY_EXISTS });
		});

		it("should return 400 when required fields are missing or password is too short", async () => {
			const res = await request(app).post("/api/auth/register").send({
				name: "Ada",
				email: "ada@example.com",
				password: "123",
			});

			expect(res.status).toBe(HttpStatus.BAD_REQUEST);
			expect(res.body.message).toBe("Password must be at least 6 characters");
			expect(res.body.errors).toEqual([
				{
					field: "password",
					message: "Password must be at least 6 characters",
				},
			]);
		});

		it("should return 400 (not 500) for malformed types or invalid email format", async () => {
			const nonStringRes = await request(app).post("/api/auth/register").send({
				name: 123,
				email: 456,
				password: "strongpassword",
			});

			expect(nonStringRes.status).toBe(HttpStatus.BAD_REQUEST);
			expect(nonStringRes.body.errors).toEqual(
				expect.arrayContaining([
					expect.objectContaining({ field: "name" }),
					expect.objectContaining({ field: "email" }),
				]),
			);

			const badEmailRes = await request(app).post("/api/auth/register").send({
				name: "Ada Lovelace",
				email: "not-an-email",
				password: "strongpassword",
			});

			expect(badEmailRes.status).toBe(HttpStatus.BAD_REQUEST);
			expect(badEmailRes.body.message).toBe("Invalid email address");
		});
	});

	describe("POST /api/auth/login", () => {
		it("should authenticate valid credentials, return accessToken, and set HttpOnly refresh cookie", async () => {
			await request(app).post("/api/auth/register").send({
				name: "Ada Lovelace",
				email: "ada@example.com",
				password: "strongpassword",
			});

			const res = await request(app).post("/api/auth/login").send({
				email: "ada@example.com",
				password: "strongpassword",
			});

			expect(res.status).toBe(HttpStatus.OK);
			expect(res.body.accessToken).toBeTypeOf("string");
			expect(res.body.user).toMatchObject({
				name: "Ada Lovelace",
				email: "ada@example.com",
				role: "USER",
			});
			expect(res.body.user.password).toBeUndefined();

			// Confirma as flags de segurança do cookie HttpOnly
			const cookies = res.headers["set-cookie"] as unknown as string[];
			expect(cookies).toBeDefined();
			expect(cookies[0]).toContain("refreshToken=");
			expect(cookies[0]).toContain("HttpOnly");
			expect(cookies[0]).toContain("Path=/api/auth");
			expect(cookies[0]).toContain("SameSite=Lax");

			// Confirma que o hash SHA-256 do refresh token foi salvo no "banco"
			expect(fakeUsers[0].refreshTokenHash).toMatch(/^[0-9a-f]{64}$/);
		});

		it("should set Secure and SameSite=None on refresh cookie in production", async () => {
			await request(app).post("/api/auth/register").send({
				name: "Ada Lovelace",
				email: "ada@example.com",
				password: "strongpassword",
			});

			// Sobrescreve temporariamente process.env.NODE_ENV apenas neste teste;
			// o vi.unstubAllEnvs() no finally garante que o valor original seja restaurado mesmo se o teste falhar
			vi.stubEnv("NODE_ENV", "production");
			try {
				const res = await request(app).post("/api/auth/login").send({
					email: "ada@example.com",
					password: "strongpassword",
				});

				expect(res.status).toBe(HttpStatus.OK);
				const cookies = res.headers["set-cookie"] as unknown as string[];
				expect(cookies).toBeDefined();
				expect(cookies[0]).toContain("HttpOnly");
				expect(cookies[0]).toContain("Secure");
				expect(cookies[0]).toContain("SameSite=None");
				expect(cookies[0]).toContain("Path=/api/auth");
			} finally {
				vi.unstubAllEnvs();
			}
		});

		it("should return 401 and not set cookie for invalid credentials", async () => {
			await request(app).post("/api/auth/register").send({
				name: "Ada Lovelace",
				email: "ada@example.com",
				password: "strongpassword",
			});

			const res = await request(app).post("/api/auth/login").send({
				email: "ada@example.com",
				password: "wrongpassword",
			});

			expect(res.status).toBe(HttpStatus.UNAUTHORIZED);
			expect(res.body).toEqual({ message: Messages.INVALID_CREDENTIALS });
			expect(res.headers["set-cookie"]).toBeUndefined();
		});
	});

	describe("GET /api/auth/me", () => {
		it("should return 401 without Authorization header", async () => {
			const res = await request(app).get("/api/auth/me");

			expect(res.status).toBe(HttpStatus.UNAUTHORIZED);
			expect(res.body).toEqual({ message: Messages.TOKEN_MISSING });
		});

		it("should return the authenticated user's public profile", async () => {
			await request(app).post("/api/auth/register").send({
				name: "Ada Lovelace",
				email: "ada@example.com",
				password: "strongpassword",
			});

			const loginRes = await request(app).post("/api/auth/login").send({
				email: "ada@example.com",
				password: "strongpassword",
			});

			const meRes = await request(app)
				.get("/api/auth/me")
				.set("Authorization", `Bearer ${loginRes.body.accessToken}`);

			expect(meRes.status).toBe(HttpStatus.OK);
			expect(meRes.body).toMatchObject({
				name: "Ada Lovelace",
				email: "ada@example.com",
				role: "USER",
			});
			expect(meRes.body.password).toBeUndefined();
		});
	});

	describe("POST /api/auth/refresh & POST /api/auth/logout", () => {
		it("should refresh tokens via HttpOnly cookie, revoke on logout, and reject refresh afterwards", async () => {
			// request.agent funciona como um navegador, persistindo cookies entre requisições
			const agent = request.agent(app);

			await agent.post("/api/auth/register").send({
				name: "Ada Lovelace",
				email: "ada@example.com",
				password: "strongpassword",
			});

			const loginRes = await agent.post("/api/auth/login").send({
				email: "ada@example.com",
				password: "strongpassword",
			});
			const loginCookie = (
				loginRes.headers["set-cookie"] as unknown as string[]
			)[0];

			// 1. Refresh com cookie válido retorna novo accessToken e atualiza o cookie
			const refreshRes = await agent.post("/api/auth/refresh");
			expect(refreshRes.status).toBe(HttpStatus.OK);
			expect(refreshRes.body.accessToken).toBeTypeOf("string");
			expect(refreshRes.headers["set-cookie"]).toBeDefined();
			expect(UserRepository.updateRefreshTokenHash).toHaveBeenCalledTimes(2);

			// 2. Logout revoga o hash no banco (null) e limpa o cookie
			const logoutRes = await agent.post("/api/auth/logout");
			expect(logoutRes.status).toBe(HttpStatus.OK);
			expect(logoutRes.body).toEqual({ message: Messages.LOGGED_OUT });
			expect(fakeUsers[0].refreshTokenHash).toBeNull();
			const clearedCookie = (
				logoutRes.headers["set-cookie"] as unknown as string[]
			)[0];
			expect(clearedCookie).toContain("refreshToken=;");
			expect(clearedCookie).toContain("Path=/api/auth");

			// 3. Refresh após logout deve falhar com 401 (tanto no agent quanto reapresentando o cookie antigo!)
			const afterLogoutRes = await agent.post("/api/auth/refresh");
			expect(afterLogoutRes.status).toBe(HttpStatus.UNAUTHORIZED);

			const replayRes = await request(app)
				.post("/api/auth/refresh")
				.set("Cookie", [loginCookie]);
			expect(replayRes.status).toBe(HttpStatus.UNAUTHORIZED);
		});

		it("should revoke the active session when a previously rotated refresh token is reused", async () => {
			const agent = request.agent(app);

			await agent.post("/api/auth/register").send({
				name: "Ada Lovelace",
				email: "ada@example.com",
				password: "strongpassword",
			});

			// 1. Login gera o refresh token T1
			const loginRes = await agent.post("/api/auth/login").send({
				email: "ada@example.com",
				password: "strongpassword",
			});
			const oldCookieT1 = (
				loginRes.headers["set-cookie"] as unknown as string[]
			)[0];

			// 2. Refresh legítimo rotaciona T1 -> T2
			const refreshRes = await agent.post("/api/auth/refresh");
			expect(refreshRes.status).toBe(HttpStatus.OK);
			const activeCookieT2 = (
				refreshRes.headers["set-cookie"] as unknown as string[]
			)[0];
			expect(activeCookieT2).not.toBe(oldCookieT1);

			// 3. Atacante reapresenta o token antigo T1 -> detecta reuso, retorna 401 e revoga a sessão no banco
			const reuseRes = await request(app)
				.post("/api/auth/refresh")
				.set("Cookie", [oldCookieT1]);
			expect(reuseRes.status).toBe(HttpStatus.UNAUTHORIZED);
			expect(fakeUsers[0].refreshTokenHash).toBeNull();

			// 4. Mesmo o token mais recente T2 deixa de funcionar (usuário precisará logar novamente)
			const afterRevocationRes = await request(app)
				.post("/api/auth/refresh")
				.set("Cookie", [activeCookieT2]);
			expect(afterRevocationRes.status).toBe(HttpStatus.UNAUTHORIZED);
		});

		it("should return 401 when refresh cookie is missing", async () => {
			const res = await request(app).post("/api/auth/refresh");

			expect(res.status).toBe(HttpStatus.UNAUTHORIZED);
			expect(res.body).toEqual({ message: Messages.TOKEN_MISSING });
		});
	});
});
