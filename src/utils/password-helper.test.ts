import { describe, expect, it } from "vitest";
import { comparePassword, hashPassword } from "./password-helper";

describe("hashPassword", () => {
	it("should generate a hash different from the plain text password", async () => {
		const password = "[PASSWORD]";
		const hash = await hashPassword(password);
		expect(hash).not.toBe(password);
		expect(hash).toBeTypeOf("string");
	});

	it("should generate different hashes for the same password", async () => {
		const password = "[PASSWORD]";
		const hash1 = await hashPassword(password);
		const hash2 = await hashPassword(password);

		expect(hash1).not.toBe(hash2);
	});
});

describe("comparePassword", () => {
	it("should return true for correct password", async () => {
		const password = "[PASSWORD]";
		const hash = await hashPassword(password);
		const result = await comparePassword(password, hash);
		expect(result).toBe(true);
	});

	it("should return false for incorrect password", async () => {
		const password = "[PASSWORD]";
		const hash = await hashPassword(password);
		const result = await comparePassword("wrongpassword", hash);
		expect(result).toBe(false);
	});
});
