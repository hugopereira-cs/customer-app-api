import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import helmet from "helmet";
import router from "./routes";
import { HttpStatus } from "./utils/http-helper";

function createApp() {
	const app = express();

	// Confia no 1º proxy reverso (Render, Railway, Fly.io) para ler o IP real do cliente no rate limit
	app.set("trust proxy", 1);

	// Adiciona headers HTTP de segurança (remove X-Powered-By, define X-Content-Type-Options, etc.)
	app.use(helmet());

	// Cria um middleware para habilitar CORS
	app.use(
		cors({
			origin: process.env.FRONTEND_URL || "http://localhost:5173",
			credentials: true,
		}),
	);

	// Cria um middleware para analisar corpos de requisição JSON
	app.use(express.json());

	// Cria um middleware para analisar cookies (deve estar antes do router)
	app.use(cookieParser());

	// Rota de healthcheck para monitoramento de plataformas de deploy (Render, Railway, Fly.io)
	app.get("/health", (_req, res) => {
		res.status(HttpStatus.OK).json({
			status: "ok",
			timestamp: new Date().toISOString(),
		});
	});

	// Usa o router para lidar com as rotas
	app.use("/api", router);

	return app;
}

export default createApp;
