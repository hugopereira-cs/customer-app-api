import { z } from "zod";

const emailSchema = z
	.string("Email is required")
	.trim()
	.toLowerCase()
	.pipe(z.email("Invalid email address"));

export const registerSchema = z.object({
	name: z.string("Name is required").trim().min(1, "Name is required"),
	email: emailSchema,
	password: z
		.string("Password is required")
		.min(6, "Password must be at least 6 characters"),
});

export const loginSchema = z.object({
	email: emailSchema,
	password: z.string("Password is required").min(1, "Password is required"),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
