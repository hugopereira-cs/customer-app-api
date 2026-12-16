import * as UserRepository from "../repositories/users-repository";
import type { LoginInput, RegisterInput } from "../schemas/auth-schemas";
import * as HttpHelper from "../utils/http-helper";
import * as JwtHelper from "../utils/jwt-helper";
import * as PasswordHelper from "../utils/password-helper";

export type { LoginInput, RegisterInput };

export const registerService = async ({
	name,
	email,
	password,
}: RegisterInput) => {
	if (!name || !email || !password || password.length < 6) {
		return HttpHelper.badRequest(HttpHelper.Messages.INVALID_USER_DATA);
	}

	email = email.trim().toLowerCase();
	name = name.trim();

	const userExists = await UserRepository.findUserByEmail(email);

	if (userExists) {
		return HttpHelper.conflict(HttpHelper.Messages.EMAIL_ALREADY_EXISTS);
	}

	password = await PasswordHelper.hashPassword(password);

	const user = await UserRepository.insertUser({ name, email, password });

	return HttpHelper.created({
		id: user.id,
		name: user.name,
		email: user.email,
		role: user.role,
		created_at: user.created_at,
	});
};

export const loginService = async ({ email, password }: LoginInput) => {
	if (!email || !password) {
		return {
			httpResponse: await HttpHelper.badRequest(
				HttpHelper.Messages.INVALID_USER_DATA,
			),
			refreshToken: null,
		};
	}

	email = email.trim().toLowerCase();

	const user = await UserRepository.findUserByEmail(email);

	if (!user) {
		return {
			httpResponse: await HttpHelper.unauthorized(
				HttpHelper.Messages.INVALID_CREDENTIALS,
			),
			refreshToken: null,
		};
	}

	const isPasswordValid = await PasswordHelper.comparePassword(
		password,
		user.password,
	);

	if (!isPasswordValid) {
		return {
			httpResponse: await HttpHelper.unauthorized(
				HttpHelper.Messages.INVALID_CREDENTIALS,
			),
			refreshToken: null,
		};
	}

	const payload = { sub: user.id, email: user.email, role: user.role };
	const accessToken = JwtHelper.generateToken(payload);
	const refreshToken = JwtHelper.generateRefreshToken(payload);

	// Salva no banco o hash do refresh token
	await UserRepository.updateRefreshTokenHash(
		user.id,
		JwtHelper.hashToken(refreshToken),
	);

	return {
		httpResponse: await HttpHelper.ok({
			accessToken,
			user: {
				id: user.id,
				name: user.name,
				email: user.email,
				role: user.role,
			},
		}),
		refreshToken,
	};
};

export const getMeService = async (userId: string) => {
	const user = await UserRepository.findUserById(userId);

	if (!user) {
		return HttpHelper.notFound(HttpHelper.Messages.INVALID_USER_DATA);
	}

	return HttpHelper.ok({
		id: user.id,
		name: user.name,
		email: user.email,
		role: user.role,
		created_at: user.created_at,
	});
};

export const refreshService = async (refreshToken?: string) => {
	if (!refreshToken) {
		return {
			httpResponse: await HttpHelper.unauthorized(
				HttpHelper.Messages.TOKEN_MISSING,
			),
			refreshToken: null,
		};
	}

	let payload: JwtHelper.TokenPayload;
	try {
		payload = JwtHelper.verifyRefreshToken(refreshToken);
	} catch {
		return {
			httpResponse: await HttpHelper.unauthorized(
				HttpHelper.Messages.TOKEN_INVALID,
			),
			refreshToken: null,
		};
	}

	const user = await UserRepository.findUserById(payload.sub);

	// Bloqueia quem já fez logout
	if (!user?.refreshTokenHash) {
		return {
			httpResponse: await HttpHelper.unauthorized(
				HttpHelper.Messages.INVALID_CREDENTIALS,
			),
			refreshToken: null,
		};
	}

	// Detecção de reuso: assinatura JWT válida da nossa API, mas hash diferente do ativo no banco
	// Indica que um refresh token antigo (já rotacionado) foi reapresentado -> revoga a sessão ativa
	if (JwtHelper.hashToken(refreshToken) !== user.refreshTokenHash) {
		await UserRepository.updateRefreshTokenHash(user.id, null);

		return {
			httpResponse: await HttpHelper.unauthorized(
				HttpHelper.Messages.TOKEN_INVALID,
			),
			refreshToken: null,
		};
	}

	const newPayload = { sub: user.id, email: user.email, role: user.role };
	const newAccessToken = JwtHelper.generateToken(newPayload);
	const newRefreshToken = JwtHelper.generateRefreshToken(newPayload);

	await UserRepository.updateRefreshTokenHash(
		user.id,
		JwtHelper.hashToken(newRefreshToken),
	);

	return {
		httpResponse: await HttpHelper.ok({
			accessToken: newAccessToken,
			user: {
				id: user.id,
				name: user.name,
				email: user.email,
				role: user.role,
			},
		}),
		refreshToken: newRefreshToken,
	};
};

export const logoutService = async (refreshToken?: string) => {
	if (refreshToken) {
		let payload: JwtHelper.TokenPayload;
		try {
			payload = JwtHelper.verifyRefreshToken(refreshToken);
			await UserRepository.updateRefreshTokenHash(payload.sub, null);
		} catch {
			// Token já expirado ou inválido — ignoramos e seguimos para limpar o cookie
		}
	}

	return HttpHelper.ok({ message: HttpHelper.Messages.LOGGED_OUT });
};
