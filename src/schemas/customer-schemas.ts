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

export const updateCustomerSchema = z
	.object({
		name: z
			.string("Name must be a string")
			.trim()
			.min(1, "Name cannot be empty")
			.optional(),
		email: emailSchema.optional(),
		status: z.boolean("Status must be a boolean").optional(),
	})
	.refine(
		(data) =>
			data.name !== undefined ||
			data.email !== undefined ||
			data.status !== undefined,
		{
			message: "At least one field (name, email, or status) must be provided",
		},
	);

export type CreateCustomerInput = z.infer<typeof createCustomerSchema>;
export type UpdateCustomerInput = z.infer<typeof updateCustomerSchema>;
