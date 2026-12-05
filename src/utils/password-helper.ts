import bcrypt from "bcryptjs";

// Fator de custo, 10 é o recomendado pelo bcrypt
const SALT_ROUNDS = 10;

export async function hashPassword(password: string): Promise<string> {
	return await bcrypt.hash(password, SALT_ROUNDS);
}

export async function comparePassword(
	password: string,
	passwordHash: string,
): Promise<boolean> {
	return await bcrypt.compare(password, passwordHash);
}
