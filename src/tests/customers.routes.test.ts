import request from "supertest";
import { beforeEach, describe, expect, it, vi } from "vitest";
import createApp from "../app";
import * as CustomerRepository from "../repositories/customers-repository";
import { HttpStatus, Messages } from "../utils/http-helper";
import { generateToken } from "../utils/jwt-helper";

// Mock da camada de repositório para testar toda a pilha HTTP sem acessar o MongoDB Atlas
vi.mock("../repositories/customers-repository", () => ({
	findAllCustomers: vi.fn(),
	findCustomerById: vi.fn(),
	insertCustomer: vi.fn(),
	updateEmailByid: vi.fn(),
	deleteCustomerById: vi.fn(),
}));

const app = createApp();

const CUSTOMER_ID = "65f1a2b3c4d5e6f7a8b9c0d1";

const userToken = generateToken({
	sub: "65f1a2b3c4d5e6f7a8b9c0a1",
	email: "user@example.com",
	role: "USER",
});

const adminToken = generateToken({
	sub: "65f1a2b3c4d5e6f7a8b9c0a2",
	email: "admin@example.com",
	role: "ADMIN",
});

const sampleCustomer = {
	id: CUSTOMER_ID,
	name: "Ada Lovelace",
	email: "ada@example.com",
	status: true,
	created_at: new Date("2026-01-01T00:00:00.000Z"),
	updated_at: new Date("2026-01-01T00:00:00.000Z"),
};

beforeEach(() => {
	vi.clearAllMocks();
});

describe("Customers routes (/api/customers)", () => {
	it("should return 401 when listing customers without a token", async () => {
		const res = await request(app).get("/api/customers");

		expect(res.status).toBe(HttpStatus.UNAUTHORIZED);
		expect(res.body).toEqual({ message: Messages.TOKEN_MISSING });
		expect(CustomerRepository.findAllCustomers).not.toHaveBeenCalled();
	});

	it("should list customers for an authenticated USER", async () => {
		vi.mocked(CustomerRepository.findAllCustomers).mockResolvedValue([
			sampleCustomer,
		]);

		const res = await request(app)
			.get("/api/customers")
			.set("Authorization", `Bearer ${userToken}`);

		expect(res.status).toBe(HttpStatus.OK);
		expect(res.body).toHaveLength(1);
		expect(res.body[0].email).toBe(sampleCustomer.email);
		expect(CustomerRepository.findAllCustomers).toHaveBeenCalledOnce();
	});

	it("should create a customer for an authenticated USER", async () => {
		vi.mocked(CustomerRepository.insertCustomer).mockResolvedValue(
			sampleCustomer,
		);

		const res = await request(app)
			.post("/api/customers")
			.set("Authorization", `Bearer ${userToken}`)
			.send({ name: "Ada Lovelace", email: "ada@example.com" });

		expect(res.status).toBe(HttpStatus.OK);
		expect(res.body.email).toBe("ada@example.com");
		expect(CustomerRepository.insertCustomer).toHaveBeenCalledWith({
			name: "Ada Lovelace",
			email: "ada@example.com",
			status: true,
		});
	});

	it("should update a customer's email for an authenticated USER", async () => {
		vi.mocked(CustomerRepository.updateEmailByid).mockResolvedValue({
			...sampleCustomer,
			email: "ada.lovelace@example.com",
		});

		const res = await request(app)
			.patch(`/api/customers/${CUSTOMER_ID}`)
			.set("Authorization", `Bearer ${userToken}`)
			.send({ email: "ada.lovelace@example.com" });

		expect(res.status).toBe(HttpStatus.OK);
		expect(res.body).toBe(Messages.CUSTOMER_UPDATED);
		expect(CustomerRepository.updateEmailByid).toHaveBeenCalledWith(
			CUSTOMER_ID,
			"ada.lovelace@example.com",
		);
	});

	it("should return 403 when a USER tries to delete a customer (RBAC)", async () => {
		const res = await request(app)
			.delete(`/api/customers/${CUSTOMER_ID}`)
			.set("Authorization", `Bearer ${userToken}`);

		expect(res.status).toBe(HttpStatus.FORBIDDEN);
		expect(res.body).toEqual({ message: Messages.FORBIDDEN });
		expect(CustomerRepository.deleteCustomerById).not.toHaveBeenCalled();
	});

	it("should allow an ADMIN to delete a customer", async () => {
		vi.mocked(CustomerRepository.deleteCustomerById).mockResolvedValue(
			sampleCustomer,
		);

		const res = await request(app)
			.delete(`/api/customers/${CUSTOMER_ID}`)
			.set("Authorization", `Bearer ${adminToken}`);

		expect(res.status).toBe(HttpStatus.OK);
		expect(res.body).toBe(Messages.CUSTOMER_DELETED);
		expect(CustomerRepository.deleteCustomerById).toHaveBeenCalledWith(
			CUSTOMER_ID,
		);
	});

	it("should return 400 when creating a customer with invalid email or status type", async () => {
		const res = await request(app)
			.post("/api/customers")
			.set("Authorization", `Bearer ${userToken}`)
			.send({ name: "Ada", email: "invalid-email", status: "yes" });

		expect(res.status).toBe(HttpStatus.BAD_REQUEST);
		expect(res.body.errors).toEqual(
			expect.arrayContaining([
				expect.objectContaining({ field: "email" }),
				expect.objectContaining({ field: "status" }),
			]),
		);
		expect(CustomerRepository.insertCustomer).not.toHaveBeenCalled();
	});

	it("should return 400 when customer ID param is not a valid MongoDB ObjectId", async () => {
		const res = await request(app)
			.get("/api/customers/invalid-id")
			.set("Authorization", `Bearer ${userToken}`);

		expect(res.status).toBe(HttpStatus.BAD_REQUEST);
		expect(res.body.message).toBe("Invalid ID");
		expect(CustomerRepository.findCustomerById).not.toHaveBeenCalled();
	});
});
