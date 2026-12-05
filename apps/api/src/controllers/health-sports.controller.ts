import type { NextFunction, Request, Response } from "express";
import { AppError } from "../middlewares/error.middleware.js";
import { HealthSportsModel } from "../models/health-sports.model.js";
import { NotificationModel } from "../models/notification.model.js";

export const HealthSportsController = {
  async getOverview(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const userId = req.user?.id;
      const [teams, fixtures, challenge, outreach] = await Promise.all([
        HealthSportsModel.listTeams(userId),
        HealthSportsModel.listFixtures(),
        HealthSportsModel.getActiveChallenge(userId),
        HealthSportsModel.getOutreachDetails(userId),
      ]);

      res.status(200).json({
        success: true,
        data: {
          teamsCount: teams.length,
          fixturesCount: fixtures.length,
          teams,
          upcomingFixtures: fixtures.slice(0, 3),
          activeChallenge: challenge,
          outreach,
        },
      });
    } catch (error) {
      next(error);
    }
  },

  async listTeams(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const teams = await HealthSportsModel.listTeams(req.user?.id);
      res.status(200).json({
        success: true,
        teams,
      });
    } catch (error) {
      next(error);
    }
  },

  async getTeam(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const { slug } = req.params as { slug: string };
      const team = await HealthSportsModel.getTeamBySlug(slug, req.user?.id);
      if (!team) {
        throw new AppError("Sports team not found.", 404);
      }

      res.status(200).json({
        success: true,
        team,
      });
    } catch (error) {
      next(error);
    }
  },

  async joinTeam(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError("Please sign in to join a team.", 401);
      }

      const { slug } = req.params as { slug: string };
      const team = await HealthSportsModel.getTeamBySlug(slug, req.user.id);
      if (!team) {
        throw new AppError("Sports team not found.", 404);
      }

      const body = (req.body ?? {}) as { note?: string };
      const { request, alreadyRequested } =
        await HealthSportsModel.createTeamJoinRequest({
          teamId: team.id,
          userId: req.user.id,
          note: body.note?.trim() || null,
        });

      if (!alreadyRequested) {
        await NotificationModel.create({
          userId: req.user.id,
          type: "social",
          title: "Request sent.",
          body: `Your request to join ${team.name} was sent. The team captain will reply in your chats.`,
          targetHref: `/health-sports/teams/${encodeURIComponent(team.slug)}`,
        });
      }

      const updatedTeam = await HealthSportsModel.getTeamBySlug(
        slug,
        req.user.id
      );

      res.status(alreadyRequested ? 200 : 201).json({
        success: true,
        alreadyRequested,
        message: "Request sent.",
        request,
        team: updatedTeam ?? { ...team, hasRequested: true },
      });
    } catch (error) {
      next(error);
    }
  },

  async listFixtures(
    _req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const fixtures = await HealthSportsModel.listFixtures();
      res.status(200).json({
        success: true,
        fixtures,
      });
    } catch (error) {
      next(error);
    }
  },

  async getChallenge(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const challenge = await HealthSportsModel.getActiveChallenge(
        req.user?.id
      );
      if (!challenge) {
        throw new AppError("No active fitness challenge found.", 404);
      }

      res.status(200).json({
        success: true,
        challenge,
      });
    } catch (error) {
      next(error);
    }
  },

  async joinChallenge(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError("Please sign in to join the challenge.", 401);
      }

      const { slug } = req.params as { slug: string };
      const existing = await HealthSportsModel.getChallengeBySlug(
        slug,
        req.user.id
      );
      if (!existing || !existing.isActive) {
        throw new AppError("Fitness challenge not found.", 404);
      }

      const { challenge, alreadyJoined } =
        await HealthSportsModel.joinChallenge({
          challengeId: existing.id,
          challengeSlug: existing.slug,
          userId: req.user.id,
        });

      if (!alreadyJoined) {
        await NotificationModel.create({
          userId: req.user.id,
          type: "system",
          title: challenge.title,
          body: "Day 1 of 30. You’re in. Log today’s walk.",
          targetHref: "/health-sports/challenge",
        });
      }

      res.status(alreadyJoined ? 200 : 201).json({
        success: true,
        alreadyJoined,
        message: "You’re in. Log today’s walk.",
        challenge,
      });
    } catch (error) {
      next(error);
    }
  },

  async getOutreach(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      const outreach = await HealthSportsModel.getOutreachDetails(req.user?.id);
      res.status(200).json({
        success: true,
        outreach,
      });
    } catch (error) {
      next(error);
    }
  },

  async createOutreachBooking(
    req: Request,
    res: Response,
    next: NextFunction
  ): Promise<void> {
    try {
      if (!req.user) {
        throw new AppError("Please sign in to book a check.", 401);
      }

      const body = req.body as {
        checkType: string;
        day?: string;
        time?: string;
        slot?: string;
        fullName?: string;
        phone?: string;
      };

      let bookingDay = body.day?.trim() || "";
      let bookingTime = body.time?.trim() || "";
      let slot = body.slot?.trim() || "";

      if (slot && (!bookingDay || !bookingTime)) {
        const parts = slot.split(" at ");
        bookingDay = bookingDay || parts[0]?.trim() || slot;
        bookingTime = bookingTime || parts[1]?.trim() || "11:00 AM";
      } else if (!slot) {
        slot = `${bookingDay} at ${bookingTime}`;
      }

      if (!bookingDay || !bookingTime || !slot) {
        throw new AppError("Select a day and time slot.", 400);
      }

      const fullName = body.fullName?.trim() || req.user.full_name;
      const phone = body.phone?.trim() || null;

      const booking = await HealthSportsModel.createHealthBooking({
        userId: req.user.id,
        checkType: body.checkType.trim(),
        bookingDay,
        bookingTime,
        slot,
        fullName,
        phone,
      });

      await NotificationModel.create({
        userId: req.user.id,
        type: "system",
        title: "You’re booked.",
        body: `${booking.checkType} on ${booking.slot}. We’ll remind you.`,
        targetHref: "/health-sports/outreach",
      });

      res.status(201).json({
        success: true,
        message: "You’re booked.",
        booking,
      });
    } catch (error) {
      next(error);
    }
  },
};
