import type { CookieOptions, Request, Response } from "express";
import * as AuthService from "../services/auth-services";
import { HttpStatus, Messages } from "../utils/http-helper";

// Opções de cookies para refresh token
const REFRESH_COOKIE_NAME = "refreshToken";
const REFRESH_COOKIE_OPTIONS: CookieOptions = {
	httpOnly: true, // impede o JS do navegador de ler o token (protege contra XSS)
	secure: process.env.NODE_ENV === "production", // exige HTTPS em produção, mas permite http://localhost em desenvolvimento
	sameSite: "lax", // reduz risco de CSRF (Cross-Site Request Forgery)
	path: "/api/auth", // o navegador só envia o cookie para /api/auth (econonomiza tráfego e reduz exposição)
	maxAge: 7 * 24 * 60 * 60 * 1000, // 7 dias
};
const CLEAR_COOKIE_OPTIONS: CookieOptions = {
	httpOnly: true,
	secure: process.env.NODE_ENV === "production",
	sameSite: "lax",
	path: "/api/auth",
};

export const register = async (req: Request, res: Response) => {
	const httpResponse = await AuthService.registerService(req.body ?? {});

	res.status(httpResponse.statusCode).json(httpResponse.body);
};

export const login = async (req: Request, res: Response) => {
	const { httpResponse, refreshToken } = await AuthService.loginService(
		req.body ?? {},
	);

	// Se existir refresh token, salva no cookie
	if (refreshToken) {
		res.cookie(REFRESH_COOKIE_NAME, refreshToken, REFRESH_COOKIE_OPTIONS);
	}

	res.status(httpResponse.statusCode).json(httpResponse.body);
};

export const me = async (req: Request, res: Response) => {
	if (!req.user) {
		return res.status(HttpStatus.UNAUTHORIZED).json({
			message: Messages.INVALID_CREDENTIALS,
		});
	}
	const httpResponse = await AuthService.getMeService(req.user.id);

	res.status(httpResponse.statusCode).json(httpResponse.body);
};

export const refresh = async (req: Request, res: Response) => {
	const token = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
	const { httpResponse, refreshToken } =
		await AuthService.refreshService(token);

	if (refreshToken) {
		res.cookie(REFRESH_COOKIE_NAME, refreshToken, REFRESH_COOKIE_OPTIONS);
	} else {
		res.clearCookie(REFRESH_COOKIE_NAME, CLEAR_COOKIE_OPTIONS);
	}

	res.status(httpResponse.statusCode).json(httpResponse.body);
};

export const logout = async (req: Request, res: Response) => {
	const token = req.cookies?.[REFRESH_COOKIE_NAME] as string | undefined;
	const httpResponse = await AuthService.logoutService(token);

	res.clearCookie(REFRESH_COOKIE_NAME, CLEAR_COOKIE_OPTIONS);

	res.status(httpResponse.statusCode).json(httpResponse.body);
};
