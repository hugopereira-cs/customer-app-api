import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { HttpStatus, Messages } from "../utils/http-helper";
import * as JwtHelper from "../utils/jwt-helper";

export const authMiddleware = (
	req: Request,
	res: Response,
	next: NextFunction,
) => {
	const authHeader = req.headers.authorization;

	if (!authHeader) {
		res.status(HttpStatus.UNAUTHORIZED).json({
			message: Messages.TOKEN_MISSING,
		});
		return;
	}

	const [scheme, token] = authHeader.split(" ");
	if (scheme !== "Bearer" || !token) {
		res.status(HttpStatus.UNAUTHORIZED).json({
			message: Messages.TOKEN_INVALID,
		});
		return;
	}

	try {
		const payload = JwtHelper.verifyToken(token);
		req.user = { id: payload.sub, email: payload.email, role: payload.role };

		next();
	} catch (error) {
		if (error instanceof jwt.TokenExpiredError) {
			res.status(HttpStatus.UNAUTHORIZED).json({
				message: Messages.TOKEN_EXPIRED,
			});
			return;
		}

		res.status(HttpStatus.UNAUTHORIZED).json({
			message: Messages.TOKEN_INVALID,
		});
	}
};
