import type { Request, Response } from "express";
import * as Service from "../services/customers-services";
import { HttpStatus, Messages } from "../utils/http-helper";

export const getCustomers = async (req: Request, res: Response) => {
	if (!req.user) {
		res.status(HttpStatus.UNAUTHORIZED).json({
			message: Messages.INVALID_CREDENTIALS,
		});
		return;
	}

	const httpResponse = await Service.getCustomersService(req.user);

	res.status(HttpStatus.OK).json(httpResponse);
};

export const getCustomerById = async (
	req: Request<{ id: string }>,
	res: Response,
) => {
	if (!req.user) {
		res.status(HttpStatus.UNAUTHORIZED).json({
			message: Messages.INVALID_CREDENTIALS,
		});
		return;
	}

	const id = req.params.id;
	const httpResponse = await Service.getCustomerByIdService(id, req.user);

	res.status(httpResponse.statusCode).json(httpResponse.body);
};

export const postCustomer = async (req: Request, res: Response) => {
	if (!req.user) {
		res.status(HttpStatus.UNAUTHORIZED).json({
			message: Messages.INVALID_CREDENTIALS,
		});
		return;
	}

	const bodyValue = req.body;
	const httpResponse = await Service.createCustomer(bodyValue, req.user);

	res.status(HttpStatus.OK).json(httpResponse);
};

export const updateEmailById = async (
	req: Request<{ id: string }>,
	res: Response,
) => {
	if (!req.user) {
		res.status(HttpStatus.UNAUTHORIZED).json({
			message: Messages.INVALID_CREDENTIALS,
		});
		return;
	}

	const id = req.params.id;
	const newEmail: string = req.body.email;
	const httpResponse = await Service.updateEmailByIdService(
		id,
		newEmail,
		req.user,
	);

	res.status(httpResponse.statusCode).json(httpResponse.body);
};

export const deleteCustomerById = async (
	req: Request<{ id: string }>,
	res: Response,
) => {
	const id = req.params.id;
	const httpResponse = await Service.deleteCustomerByIdService(id);

	res.status(httpResponse.statusCode).json(httpResponse.body);
};
