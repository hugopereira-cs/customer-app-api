import { z } from "zod";

const objectIdRegex = /^[0-9a-fA-F]{24}$/;

const emailSchema = z
	.string("Email is required")
	.trim()
	.toLowerCase()
	.pipe(z.email("Invalid email address"));

export const customerIdParamSchema = z.object({
	id: z.string().regex(objectIdRegex, "Invalid ID"),
});

export const createCustomerSchema = z.object({
	name: z.string("Name is required").trim().min(1, "Name is required"),
	email: emailSchema,
	status: z.boolean().optional().default(true),
});

export const updateCustomerEmailSchema = z.object({
	email: emailSchema,
});

export type CreateCustomerInput = z.infer<typeof createCustomerSchema>;
export type UpdateCustomerEmailInput = z.infer<
	typeof updateCustomerEmailSchema
>;
