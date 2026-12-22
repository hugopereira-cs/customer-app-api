import prismaClient from "../prisma";
import type { CreateCustomerInput } from "../schemas/customer-schemas";

export interface CreateCustomerRecordInput extends CreateCustomerInput {
	userId: string;
}

export const findAllCustomers = async (userId?: string) => {
	const customers = await prismaClient.customer.findMany({
		where: userId ? { userId } : undefined,
	});

	return customers;
};

export const findCustomerById = async (id: string, userId?: string) => {
	const customer = await prismaClient.customer.findFirstOrThrow({
		where: {
			id,
			...(userId ? { userId } : {}),
		},
	});

	return customer;
};

export const insertCustomer = async (
	customerData: CreateCustomerRecordInput,
) => {
	const customer = await prismaClient.customer.create({
		data: customerData,
	});

	return customer;
};

export const updateEmailByid = async (
	id: string,
	email: string,
	userId?: string,
) => {
	const customer = await prismaClient.customer.update({
		where: {
			id,
			...(userId ? { userId } : {}),
		},
		data: {
			email,
		},
	});

	return customer;
};

export const deleteCustomerById = async (id: string) => {
	const result = await prismaClient.customer.delete({
		where: {
			id,
		},
	});

	return result;
};
