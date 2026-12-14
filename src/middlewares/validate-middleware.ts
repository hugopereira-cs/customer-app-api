import type { NextFunction, Request, Response } from "express";
import type { ZodType } from "zod";
import { HttpStatus } from "../utils/http-helper";

const formatValidationError = (
	issues: { path: PropertyKey[]; message: string }[],
) => ({
	message: issues[0]?.message ?? "Validation error",
	errors: issues.map((issue) => ({
		field: issue.path.map(String).join("."),
		message: issue.message,
	})),
});

// Middleware factory para validar e sanitizar req.body com Zod
export const validateBody = (schema: ZodType) => {
	return (req: Request, res: Response, next: NextFunction) => {
		const result = schema.safeParse(req.body ?? {});

		if (!result.success) {
			res
				.status(HttpStatus.BAD_REQUEST)
				.json(formatValidationError(result.error.issues));
			return;
		}

		// Substitui req.body pelos dados validados, sanitizados (trim/toLowerCase) e sem campos extras
		req.body = result.data;
		next();
	};
};

// Middleware factory para validar req.params com Zod (ex.: MongoDB ObjectId)
export const validateParams = (schema: ZodType) => {
	return (req: Request, res: Response, next: NextFunction) => {
		const result = schema.safeParse(req.params);

		if (!result.success) {
			res
				.status(HttpStatus.BAD_REQUEST)
				.json(formatValidationError(result.error.issues));
			return;
		}

		next();
	};
};
