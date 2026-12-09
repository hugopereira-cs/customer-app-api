import type { Role } from "@prisma/client";
import type { NextFunction, Request, Response } from "express";
import { HttpStatus, Messages } from "../utils/http-helper";

// Função que recebe os roles e retorna o middleware
export const requireRole = (...allowedRoles: Role[]) => {
	return (req: Request, res: Response, next: NextFunction) => {
		// 1. Se !req.user -> 401 Unauthorized (proteção extra)
		if (!req.user) {
			res
				.status(HttpStatus.UNAUTHORIZED)
				.json({ message: Messages.INVALID_CREDENTIALS });
			return;
		}
		// 2. Se !allowedRoles.includes(req.user.role) -> 403 Forbidden
		if (!allowedRoles.includes(req.user.role)) {
			res.status(HttpStatus.FORBIDDEN).json({ message: Messages.FORBIDDEN });
			return;
		}
		// 3. Caso contrário -> next()
		next();
	};
};
