import { rateLimit } from "express-rate-limit";
import { HttpStatus, Messages } from "../utils/http-helper";

interface RateLimiterConfig {
	windowMs: number;
	limit: number;
	skipInTest?: boolean;
}

// Factory reutilizável para criar limitadores de taxa com resposta padronizada { message }
export const createRateLimiter = ({
	windowMs,
	limit,
	skipInTest = true,
}: RateLimiterConfig) =>
	rateLimit({
		windowMs,
		limit,
		standardHeaders: "draft-8", // Envia headers padrão RateLimit / RateLimit-Policy
		legacyHeaders: false, // Desabilita headers legados X-RateLimit-*
		statusCode: HttpStatus.TOO_MANY_REQUESTS,
		message: { message: Messages.TOO_MANY_REQUESTS },
		// Em testes de integração (NODE_ENV=test), desabilita por padrão para não travar a suíte no mesmo IP
		skip: () => skipInTest && process.env.NODE_ENV === "test",
	});

// Proteção contra força bruta em login e spam em cadastro: 10 tentativas a cada 15 min por IP
export const authRateLimiter = createRateLimiter({
	windowMs: 15 * 60 * 1000,
	limit: 10,
});

// Limite mais folgado para renovação de token: 30 tentativas a cada 15 min por IP
export const refreshRateLimiter = createRateLimiter({
	windowMs: 15 * 60 * 1000,
	limit: 30,
});
