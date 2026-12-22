import { Prisma } from "@prisma/client";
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
	updateCustomerById: vi.fn(),
	deleteCustomerById: vi.fn(),
}));

const app = createApp();

const CUSTOMER_ID = "65f1a2b3c4d5e6f7a8b9c0d1";
const USER_ID = "65f1a2b3c4d5e6f7a8b9c0a1";
const ADMIN_ID = "65f1a2b3c4d5e6f7a8b9c0a2";
const OTHER_USER_ID = "65f1a2b3c4d5e6f7a8b9c0a3";

const userToken = generateToken({
	sub: USER_ID,
	email: "user@example.com",
	role: "USER",
});

const otherUserToken = generateToken({
	sub: OTHER_USER_ID,
	email: "other@example.com",
	role: "USER",
});

const adminToken = generateToken({
	sub: ADMIN_ID,
	email: "admin@example.com",
	role: "ADMIN",
});

const sampleCustomer = {
	id: CUSTOMER_ID,
	name: "Ada Lovelace",
	email: "ada@example.com",
	status: true,
	userId: USER_ID,
	created_at: new Date("2026-01-01T00:00:00.000Z"),
	updated_at: new Date("2026-01-01T00:00:00.000Z"),
};

const createNotFoundError = () =>
	new Prisma.PrismaClientKnownRequestError("Record not found", {
		code: "P2025",
		clientVersion: "6.19.3",
	});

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

	it("should list only the authenticated USER's own customers (ownership isolation)", async () => {
		vi.mocked(CustomerRepository.findAllCustomers).mockResolvedValue([
			sampleCustomer,
		]);

		const res = await request(app)
			.get("/api/customers")
			.set("Authorization", `Bearer ${userToken}`);

		expect(res.status).toBe(HttpStatus.OK);
		expect(res.body).toHaveLength(1);
		expect(res.body[0].email).toBe(sampleCustomer.email);
		expect(CustomerRepository.findAllCustomers).toHaveBeenCalledWith(USER_ID);
	});

	it("should list all customers across users for an ADMIN", async () => {
		vi.mocked(CustomerRepository.findAllCustomers).mockResolvedValue([
			sampleCustomer,
		]);

		const res = await request(app)
			.get("/api/customers")
			.set("Authorization", `Bearer ${adminToken}`);

		expect(res.status).toBe(HttpStatus.OK);
		expect(res.body).toHaveLength(1);
		expect(CustomerRepository.findAllCustomers).toHaveBeenCalledWith(undefined);
	});

	it("should create a customer bound to the authenticated user's JWT id and ignore spoofed userId", async () => {
		vi.mocked(CustomerRepository.insertCustomer).mockResolvedValue(
			sampleCustomer,
		);

		const res = await request(app)
			.post("/api/customers")
			.set("Authorization", `Bearer ${userToken}`)
			.send({
				name: "Ada Lovelace",
				email: "ada@example.com",
				userId: OTHER_USER_ID, // Deve ser ignorado pelo Zod + serviço
			});

		expect(res.status).toBe(HttpStatus.OK);
		expect(res.body.email).toBe("ada@example.com");
		expect(CustomerRepository.insertCustomer).toHaveBeenCalledWith({
			name: "Ada Lovelace",
			email: "ada@example.com",
			status: true,
			userId: USER_ID,
		});
	});

	it("should return 404 when a USER tries to fetch another user's customer (BOLA protection)", async () => {
		vi.mocked(CustomerRepository.findCustomerById).mockRejectedValue(
			createNotFoundError(),
		);

		const res = await request(app)
			.get(`/api/customers/${CUSTOMER_ID}`)
			.set("Authorization", `Bearer ${otherUserToken}`);

		expect(res.status).toBe(HttpStatus.NOT_FOUND);
		expect(res.body).toEqual({ message: Messages.CUSTOMER_NOT_FOUND });
		expect(CustomerRepository.findCustomerById).toHaveBeenCalledWith(
			CUSTOMER_ID,
			OTHER_USER_ID,
		);
	});

	it("should allow an ADMIN to fetch any customer by ID", async () => {
		vi.mocked(CustomerRepository.findCustomerById).mockResolvedValue(
			sampleCustomer,
		);

		const res = await request(app)
			.get(`/api/customers/${CUSTOMER_ID}`)
			.set("Authorization", `Bearer ${adminToken}`);

		expect(res.status).toBe(HttpStatus.OK);
		expect(res.body.id).toBe(CUSTOMER_ID);
		expect(CustomerRepository.findCustomerById).toHaveBeenCalledWith(
			CUSTOMER_ID,
			undefined,
		);
	});

	it("should update only a customer's email and return the updated customer", async () => {
		const updatedCustomer = {
			...sampleCustomer,
			email: "ada.lovelace@example.com",
		};
		vi.mocked(CustomerRepository.updateCustomerById).mockResolvedValue(
			updatedCustomer,
		);

		const res = await request(app)
			.patch(`/api/customers/${CUSTOMER_ID}`)
			.set("Authorization", `Bearer ${userToken}`)
			.send({ email: "  ADA.Lovelace@Example.com  " });

		expect(res.status).toBe(HttpStatus.OK);
		expect(res.body).toMatchObject({
			id: CUSTOMER_ID,
			email: "ada.lovelace@example.com",
			status: true,
		});
		expect(CustomerRepository.updateCustomerById).toHaveBeenCalledWith(
			CUSTOMER_ID,
			{ email: "ada.lovelace@example.com" },
			USER_ID,
		);
	});

	it("should update only a customer's status when owned by the authenticated USER", async () => {
		const updatedCustomer = {
			...sampleCustomer,
			status: false,
		};
		vi.mocked(CustomerRepository.updateCustomerById).mockResolvedValue(
			updatedCustomer,
		);

		const res = await request(app)
			.patch(`/api/customers/${CUSTOMER_ID}`)
			.set("Authorization", `Bearer ${userToken}`)
			.send({ status: false });

		expect(res.status).toBe(HttpStatus.OK);
		expect(res.body).toMatchObject({
			id: CUSTOMER_ID,
			status: false,
		});
		expect(CustomerRepository.updateCustomerById).toHaveBeenCalledWith(
			CUSTOMER_ID,
			{ status: false },
			USER_ID,
		);
	});

	it("should update multiple customer fields at once and strip spoofed userId", async () => {
		const updatedCustomer = {
			...sampleCustomer,
			name: "Augusta Ada",
			email: "augusta@example.com",
			status: false,
		};
		vi.mocked(CustomerRepository.updateCustomerById).mockResolvedValue(
			updatedCustomer,
		);

		const res = await request(app)
			.patch(`/api/customers/${CUSTOMER_ID}`)
			.set("Authorization", `Bearer ${userToken}`)
			.send({
				name: "  Augusta Ada  ",
				email: "AUGUSTA@example.com",
				status: false,
				userId: OTHER_USER_ID, // Deve ser descartado pelo Zod
			});

		expect(res.status).toBe(HttpStatus.OK);
		expect(res.body).toMatchObject({
			id: CUSTOMER_ID,
			name: "Augusta Ada",
			email: "augusta@example.com",
			status: false,
		});
		expect(CustomerRepository.updateCustomerById).toHaveBeenCalledWith(
			CUSTOMER_ID,
			{
				name: "Augusta Ada",
				email: "augusta@example.com",
				status: false,
			},
			USER_ID,
		);
	});

	it("should return 400 when updating a customer with empty body or non-boolean status", async () => {
		const emptyRes = await request(app)
			.patch(`/api/customers/${CUSTOMER_ID}`)
			.set("Authorization", `Bearer ${userToken}`)
			.send({});

		expect(emptyRes.status).toBe(HttpStatus.BAD_REQUEST);
		expect(emptyRes.body.message).toBe(
			"At least one field (name, email, or status) must be provided",
		);

		const badStatusRes = await request(app)
			.patch(`/api/customers/${CUSTOMER_ID}`)
			.set("Authorization", `Bearer ${userToken}`)
			.send({ status: "false" });

		expect(badStatusRes.status).toBe(HttpStatus.BAD_REQUEST);
		expect(badStatusRes.body.errors).toEqual(
			expect.arrayContaining([expect.objectContaining({ field: "status" })]),
		);
		expect(CustomerRepository.updateCustomerById).not.toHaveBeenCalled();
	});

	it("should return 404 when a USER tries to update another user's customer (BOLA protection)", async () => {
		vi.mocked(CustomerRepository.updateCustomerById).mockRejectedValue(
			createNotFoundError(),
		);

		const res = await request(app)
			.patch(`/api/customers/${CUSTOMER_ID}`)
			.set("Authorization", `Bearer ${otherUserToken}`)
			.send({ status: false });

		expect(res.status).toBe(HttpStatus.NOT_FOUND);
		expect(res.body).toEqual({ message: Messages.CUSTOMER_NOT_FOUND });
		expect(CustomerRepository.updateCustomerById).toHaveBeenCalledWith(
			CUSTOMER_ID,
			{ status: false },
			OTHER_USER_ID,
		);
	});

	it("should allow an ADMIN to update any customer", async () => {
		const updatedCustomer = {
			...sampleCustomer,
			email: "admin.updated@example.com",
			status: false,
		};
		vi.mocked(CustomerRepository.updateCustomerById).mockResolvedValue(
			updatedCustomer,
		);

		const res = await request(app)
			.patch(`/api/customers/${CUSTOMER_ID}`)
			.set("Authorization", `Bearer ${adminToken}`)
			.send({ email: "admin.updated@example.com", status: false });

		expect(res.status).toBe(HttpStatus.OK);
		expect(res.body).toMatchObject({
			id: CUSTOMER_ID,
			email: "admin.updated@example.com",
			status: false,
		});
		expect(CustomerRepository.updateCustomerById).toHaveBeenCalledWith(
			CUSTOMER_ID,
			{ email: "admin.updated@example.com", status: false },
			undefined,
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
