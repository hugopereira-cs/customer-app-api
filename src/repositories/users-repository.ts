import type { Prisma } from "@prisma/client";
import prismaClient from "../prisma";

export const findUserByEmail = async (email: string) => {
	const user = await prismaClient.user.findUnique({
		where: {
			email: email,
		},
	});
	return user;
};

export const findUserById = async (id: string) => {
	const user = await prismaClient.user.findUnique({
		where: {
			id: id,
		},
	});
	return user;
};

export const insertUser = async (userData: Prisma.UserCreateInput) => {
	const user = await prismaClient.user.create({
		data: userData,
	});
	return user;
};

export const updateRefreshTokenHash = async (
	id: string,
	refreshTokenHash: string | null,
) => {
	const user = await prismaClient.user.update({
		where: {
			id: id,
		},
		data: {
			refreshTokenHash,
		},
	});
	return user;
};
