import bcrypt from "bcryptjs";

// Fator de custo, 10 é o recomendado pelo bcrypt
const SALT_ROUNDS = 10;

// Hash da senha
export async function hashPassword(password: string): Promise<string> {
	return await bcrypt.hash(password, SALT_ROUNDS);
}

// Compara a senha
export async function comparePassword(
	password: string,
	passwordHash: string,
): Promise<boolean> {
	return await bcrypt.compare(password, passwordHash);
}
