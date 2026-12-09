import * as UserRepository from "../repositories/users-repository";
import * as HttpHelper from "../utils/http-helper";
import * as JwtHelper from "../utils/jwt-helper";
import * as PasswordHelper from "../utils/password-helper";

export interface RegisterInput {
	name: string;
	email: string;
	password: string;
}

export interface LoginInput {
	email: string;
	password: string;
}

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
		return HttpHelper.badRequest(HttpHelper.Messages.INVALID_USER_DATA);
	}

	email = email.trim().toLowerCase();

	const user = await UserRepository.findUserByEmail(email);

	if (!user) {
		return HttpHelper.unauthorized(HttpHelper.Messages.INVALID_CREDENTIALS);
	}

	const isPasswordValid = await PasswordHelper.comparePassword(
		password,
		user.password,
	);

	if (!isPasswordValid) {
		return HttpHelper.unauthorized(HttpHelper.Messages.INVALID_CREDENTIALS);
	}

	const accessToken = JwtHelper.generateToken({
		sub: user.id,
		email: user.email,
		role: user.role,
	});

	return HttpHelper.ok({
		accessToken,
		user: {
			id: user.id,
			name: user.name,
			email: user.email,
			role: user.role,
		},
	});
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
