import prismaClient from "../prisma";
import type {
	CreateCustomerInput,
	UpdateCustomerInput,
} from "../schemas/customer-schemas";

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

export const updateCustomerById = async (
	id: string,
	data: UpdateCustomerInput,
	userId?: string,
) => {
	const customer = await prismaClient.customer.update({
		where: {
			id,
			...(userId ? { userId } : {}),
		},
		data,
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
