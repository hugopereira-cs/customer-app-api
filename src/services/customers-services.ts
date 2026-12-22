import { Prisma, type Role } from "@prisma/client";
import * as CustomerRepository from "../repositories/customers-repository";
import type {
	CreateCustomerInput,
	UpdateCustomerInput,
} from "../schemas/customer-schemas";
import * as HttpResponse from "../utils/http-helper";

export interface AuthenticatedActor {
	id: string;
	role: Role;
}

// Usuários comuns só enxergam/alteram os próprios clientes (previne BOLA/IDOR);
// ADMINs têm visão global (escopo undefined = sem filtro de dono)
const getOwnerScope = (actor: AuthenticatedActor): string | undefined =>
	actor.role === "ADMIN" ? undefined : actor.id;

export const getCustomersService = async (actor: AuthenticatedActor) => {
	const result = await CustomerRepository.findAllCustomers(
		getOwnerScope(actor),
	);

	return result;
};

export const getCustomerByIdService = async (
	id: string,
	actor: AuthenticatedActor,
) => {
	if (!/^[0-9a-fA-F]{24}$/.test(id)) {
		return HttpResponse.badRequest(HttpResponse.Messages.INVALID_ID);
	}

	try {
		const customer = await CustomerRepository.findCustomerById(
			id,
			getOwnerScope(actor),
		);

		return HttpResponse.ok(customer);
	} catch (error) {
		if (
			error instanceof Prisma.PrismaClientKnownRequestError &&
			error.code === "P2025"
		) {
			return HttpResponse.notFound(HttpResponse.Messages.CUSTOMER_NOT_FOUND);
		}

		throw error;
	}
};

export const createCustomer = async (
	customer: CreateCustomerInput,
	actor: AuthenticatedActor,
) => {
	// userId sempre vem do token JWT autenticado, nunca do corpo da requisição
	const result = await CustomerRepository.insertCustomer({
		...customer,
		userId: actor.id,
	});

	return result;
};

export const updateCustomerByIdService = async (
	id: string,
	data: UpdateCustomerInput,
	actor: AuthenticatedActor,
) => {
	if (!/^[0-9a-fA-F]{24}$/.test(id)) {
		return HttpResponse.badRequest(HttpResponse.Messages.INVALID_ID);
	}

	if (
		data.name === undefined &&
		data.email === undefined &&
		data.status === undefined
	) {
		return HttpResponse.badRequest(HttpResponse.Messages.INVALID_CUSTOMER);
	}

	try {
		const customer = await CustomerRepository.updateCustomerById(
			id,
			data,
			getOwnerScope(actor),
		);

		return HttpResponse.ok(customer);
	} catch (error) {
		if (
			error instanceof Prisma.PrismaClientKnownRequestError &&
			error.code === "P2025"
		) {
			return HttpResponse.notFound(HttpResponse.Messages.CUSTOMER_NOT_FOUND);
		}

		throw error;
	}
};

export const deleteCustomerByIdService = async (id: string) => {
	if (!/^[0-9a-fA-F]{24}$/.test(id)) {
		return HttpResponse.badRequest(HttpResponse.Messages.INVALID_ID);
	}

	try {
		await CustomerRepository.deleteCustomerById(id);

		return HttpResponse.ok(HttpResponse.Messages.CUSTOMER_DELETED);
	} catch (error) {
		if (
			error instanceof Prisma.PrismaClientKnownRequestError &&
			error.code === "P2025"
		) {
			return HttpResponse.notFound(HttpResponse.Messages.CUSTOMER_NOT_FOUND);
		}

		throw error;
	}
};
