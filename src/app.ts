import cookieParser from "cookie-parser";
import cors from "cors";
import express from "express";
import router from "./routes";

function createApp() {
	const app = express();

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

	// Usa o router para lidar com as rotas
	app.use("/api", router);

	return app;
}

export default createApp;
