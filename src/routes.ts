import { Router } from "express";
import * as AuthController from "./controllers/auth-controller";
import * as CustomerController from "./controllers/customers-controller";
import { authMiddleware } from "./middlewares/auth-middleware";
import { requireRole } from "./middlewares/role-middleware";

const router = Router();

// Rotas públicas
router.post("/auth/register", AuthController.register);
router.post("/auth/login", AuthController.login);
router.post("/auth/refresh", AuthController.refresh);
router.post("/auth/logout", AuthController.logout);

// Rotas privadas
router.use("/customers", authMiddleware);
router.get("/auth/me", authMiddleware, AuthController.me);

router.get("/customers", CustomerController.getCustomers);
router.post("/customers", CustomerController.postCustomer);
router.get("/customers/:id", CustomerController.getCustomerById);
router.patch("/customers/:id", CustomerController.updateEmailById);
router.delete(
	"/customers/:id",
	requireRole("ADMIN"),
	CustomerController.deleteCustomerById,
);

export default router;
