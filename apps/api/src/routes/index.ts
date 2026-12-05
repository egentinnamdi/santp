import { Router } from "express";
import { requirePhase } from "../middlewares/phase.middleware.js";
import { adminRouter } from "./admin.routes.js";
import { authRouter } from "./auth.routes.js";
import { chatRouter } from "./chat.routes.js";
import { healthRouter } from "./health.routes.js";
import { homeRouter } from "./home.routes.js";
import { learnRouter } from "./learn.routes.js";
import { newsRouter } from "./news.routes.js";
import { notificationRouter } from "./notification.routes.js";
import { paymentRouter } from "./payment.routes.js";
import { profileRouter } from "./profile.routes.js";
import { searchRouter } from "./search.routes.js";
import { systemRouter } from "./system.routes.js";

export const apiRouter = Router();

// Always-on core routes (Phase 1 Auth, Health, System Phase state, Admin console)
apiRouter.use("/health", healthRouter);
apiRouter.use("/system", systemRouter);
apiRouter.use("/auth", authRouter);
apiRouter.use("/admin", adminRouter);

// Phase 2 routes
apiRouter.use("/home", requirePhase(2), homeRouter);
apiRouter.use("/notifications", requirePhase(2), notificationRouter);
apiRouter.use("/search", requirePhase(2), searchRouter);

// Phase 3 routes (also guarded inside learnRouter)
apiRouter.use("/learn", learnRouter);

// Phase 4 routes (guarded inside newsRouter)
apiRouter.use("/news", newsRouter);

// Phase 5/6 routes (guarded inside chatRouter)
apiRouter.use("/chats", chatRouter);

// Phase 7 routes (Figma 06 Payments — guarded inside paymentRouter)
apiRouter.use("/payments", paymentRouter);

// Phase 8 routes (Figma 07 Profile, settings & help — guarded inside profileRouter)
apiRouter.use("/profile", profileRouter);
