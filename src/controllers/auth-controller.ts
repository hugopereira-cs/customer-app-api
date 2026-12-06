import type { Request, Response } from "express";
import * as AuthService from "../services/auth-services";

export const register = async (req: Request, res: Response) => {
	const httpResponse = await AuthService.registerService(req.body ?? {});

	res.status(httpResponse.statusCode).json(httpResponse.body);
};

export const login = async (req: Request, res: Response) => {
	const httpResponse = await AuthService.loginService(req.body ?? {});
	res.status(httpResponse.statusCode).json(httpResponse.body);
};
