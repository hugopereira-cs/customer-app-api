interface HttpResponse {
	statusCode: number;
	body: unknown;
}

export const HttpStatus = {
	OK: 200,
	CREATED: 201,
	NO_CONTENT: 204,
	BAD_REQUEST: 400,
	UNAUTHORIZED: 401,
	FORBIDDEN: 403,
	NOT_FOUND: 404,
	CONFLICT: 409,
	TOO_MANY_REQUESTS: 429,
} as const;

export const Messages = {
	INVALID_ID: "Invalid ID",
	INVALID_CUSTOMER: "Invalid customer data",
	CUSTOMER_CREATED: "Customer created successfully",
	CUSTOMER_DELETED: "Customer deleted successfully",
	CUSTOMER_NOT_FOUND: "Customer not found",
	CUSTOMER_UPDATED: "Customer updated successfully",
	ID_EXISTS: "This ID already exists. Please choose a different ID.",
	INVALID_EMAIL: "Invalid email address",
	INVALID_CREDENTIALS: "Invalid credentials",
	EMAIL_ALREADY_EXISTS: "Email already exists",
	TOKEN_MISSING: "Token is missing",
	TOKEN_INVALID: "Token is invalid",
	TOKEN_EXPIRED: "Token is expired",
	INVALID_USER_DATA: "Invalid user data",
	FORBIDDEN: "Insufficient permissions",
	LOGGED_OUT: "Logged out successfully",
	TOO_MANY_REQUESTS: "Too many requests, please try again later",
} as const;

export const ok = async (data: unknown): Promise<HttpResponse> => ({
	statusCode: HttpStatus.OK,
	body: data,
});

export const created = async (data: unknown): Promise<HttpResponse> => ({
	statusCode: HttpStatus.CREATED,
	body: data,
});

export const noContent = async (): Promise<HttpResponse> => ({
	statusCode: HttpStatus.NO_CONTENT,
	body: null,
});

export const badRequest = async (message: string): Promise<HttpResponse> => ({
	statusCode: HttpStatus.BAD_REQUEST,
	body: { message },
});

export const notFound = async (message: string): Promise<HttpResponse> => ({
	statusCode: HttpStatus.NOT_FOUND,
	body: { message },
});

export const unauthorized = async (message: string): Promise<HttpResponse> => ({
	statusCode: HttpStatus.UNAUTHORIZED,
	body: { message },
});

export const forbidden = async (message: string): Promise<HttpResponse> => ({
	statusCode: HttpStatus.FORBIDDEN,
	body: { message },
});

export const conflict = async (message: string): Promise<HttpResponse> => ({
	statusCode: HttpStatus.CONFLICT,
	body: { message },
});
