import { Router } from "express";
import * as AuthController from "./controllers/auth-controller";
import * as CustomerController from "./controllers/customers-controller";
import { authMiddleware } from "./middlewares/auth-middleware";
import {
	authRateLimiter,
	refreshRateLimiter,
} from "./middlewares/rate-limit-middleware";
import { requireRole } from "./middlewares/role-middleware";
import {
	validateBody,
	validateParams,
} from "./middlewares/validate-middleware";
import { loginSchema, registerSchema } from "./schemas/auth-schemas";
import {
	createCustomerSchema,
	customerIdParamSchema,
	updateCustomerEmailSchema,
} from "./schemas/customer-schemas";

const router = Router();

// Rotas públicas
router.post(
	"/auth/register",
	authRateLimiter,
	validateBody(registerSchema),
	AuthController.register,
);
router.post(
	"/auth/login",
	authRateLimiter,
	validateBody(loginSchema),
	AuthController.login,
);
router.post("/auth/refresh", refreshRateLimiter, AuthController.refresh);
router.post("/auth/logout", AuthController.logout);

// Rotas privadas
router.use("/customers", authMiddleware);
router.get("/auth/me", authMiddleware, AuthController.me);

router.get("/customers", CustomerController.getCustomers);
router.post(
	"/customers",
	validateBody(createCustomerSchema),
	CustomerController.postCustomer,
);
router.get(
	"/customers/:id",
	validateParams(customerIdParamSchema),
	CustomerController.getCustomerById,
);
router.patch(
	"/customers/:id",
	validateParams(customerIdParamSchema),
	validateBody(updateCustomerEmailSchema),
	CustomerController.updateEmailById,
);
router.delete(
	"/customers/:id",
	requireRole("ADMIN"),
	validateParams(customerIdParamSchema),
	CustomerController.deleteCustomerById,
);

export default router;
