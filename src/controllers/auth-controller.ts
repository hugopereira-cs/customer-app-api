import type { Request, Response } from "express";
import * as AuthService from "../services/auth-services";
import { HttpStatus, Messages } from "../utils/http-helper";

export const register = async (req: Request, res: Response) => {
	const httpResponse = await AuthService.registerService(req.body ?? {});

	res.status(httpResponse.statusCode).json(httpResponse.body);
};

export const login = async (req: Request, res: Response) => {
	const httpResponse = await AuthService.loginService(req.body ?? {});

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
