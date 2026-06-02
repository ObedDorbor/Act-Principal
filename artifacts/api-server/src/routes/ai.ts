import { Router, type IRouter } from "express";
import { db, attendanceTable, classesTable, classEnrollmentsTable, submissionsTable, aiInteractionsTable, usersTable } from "@workspace/db";
import { eq, and, desc } from "drizzle-orm";
import {
  StudyCompanionChatBody,
  AnalyzeWritingIntegrityBody,
  ListAIInteractionsQueryParams,
} from "@workspace/api-zod";
import { requireAuth, requireRole, AuthRequest } from "../lib/auth";

const router: IRouter = Router();

// POST /ai/study-companion/chat
router.post("/ai/study-companion/chat", requireAuth, requireRole("student", "admin"), async (req, res): Promise<void> => {
  const parsed = StudyCompanionChatBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { studentId, message, conversationHistory } = parsed.data;
  const authUser = (req as AuthRequest).user;

  // Fetch missed classes for context
  const today = new Date().toISOString().split("T")[0];
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];

  const missedRecords = await db
    .select({ attendance: attendanceTable, className: classesTable.name })
    .from(attendanceTable)
    .leftJoin(classesTable, eq(attendanceTable.classId, classesTable.id))
    .where(
      and(
        eq(attendanceTable.studentId, studentId),
        eq(attendanceTable.status, "absent"),
      )
    )
    .orderBy(desc(attendanceTable.date))
    .limit(10);

  const missedClasses = missedRecords.map((r) => ({
    className: r.className ?? "Unknown",
    date: r.attendance.date,
  }));

  // Build context-aware response (simulated AI - replace with real API call)
  const missedContext = missedClasses.length > 0
    ? `The student has missed the following classes recently: ${missedClasses.map((m) => `${m.className} on ${m.date}`).join(", ")}.`
    : "The student has good attendance with no recent missed classes.";

  // Simulated AI response with context
  const responses = [
    `Based on your attendance record, I can see you've missed some important sessions. ${message.toLowerCase().includes("what") ? "Great question!" : "I understand."} Let me help you catch up on the material you missed.`,
    `I've reviewed your attendance and attendance gaps. For the topics covered in your missed classes, here are the key concepts you should focus on: understanding core principles, reviewing lecture notes from classmates, and practicing with past examples.`,
    `Your attendance shows some gaps we should address. I'm here to help you understand everything you missed. Based on your question "${message}", let me walk you through the relevant material step by step.`,
  ];

  const reply = responses[Math.floor(Math.random() * responses.length)];
  const tokensUsed = Math.floor(100 + Math.random() * 200);

  // Log interaction
  const [interaction] = await db.insert(aiInteractionsTable).values({
    userId: authUser.id,
    type: "study_companion",
    tokensUsed,
    requestPayload: JSON.stringify({ message }),
    responsePayload: JSON.stringify({ reply }),
  }).returning();

  res.json({
    reply,
    missedClasses,
    tokensUsed,
    interactionId: interaction.id,
  });
});

// POST /ai/integrity/analyze
router.post("/ai/integrity/analyze", requireAuth, requireRole("teacher", "admin"), async (req, res): Promise<void> => {
  const parsed = AnalyzeWritingIntegrityBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { submissionId, studentId, content } = parsed.data;
  const authUser = (req as AuthRequest).user;

  // Fetch past 3 submissions for baseline
  const pastSubmissions = await db
    .select()
    .from(submissionsTable)
    .where(
      and(
        eq(submissionsTable.studentId, studentId),
      )
    )
    .orderBy(desc(submissionsTable.submittedAt))
    .limit(4); // includes current if submitted

  // Stylometric analysis helpers
  function analyzeText(text: string) {
    const sentences = text.split(/[.!?]+/).filter((s) => s.trim().length > 0);
    const words = text.split(/\s+/).filter((w) => w.length > 0);
    const avgSentenceLength = sentences.length > 0 ? words.length / sentences.length : 0;

    // Vocabulary complexity: ratio of words with 3+ syllables
    const complexWords = words.filter((w) => {
      const vowelGroups = w.toLowerCase().match(/[aeiouy]+/g) ?? [];
      return vowelGroups.length >= 3;
    });
    const vocabularyComplexity = words.length > 0 ? complexWords.length / words.length : 0;

    return { avgSentenceLength, vocabularyComplexity };
  }

  const currentMetrics = analyzeText(content);
  const baselineMetrics = pastSubmissions.length > 1
    ? pastSubmissions.slice(1).reduce(
        (acc, sub, i) => {
          const m = analyzeText(sub.content);
          return {
            avgSentenceLength: acc.avgSentenceLength + m.avgSentenceLength,
            vocabularyComplexity: acc.vocabularyComplexity + m.vocabularyComplexity,
            count: acc.count + 1,
          };
        },
        { avgSentenceLength: 0, vocabularyComplexity: 0, count: 0 }
      )
    : null;

  const baselineAvgSentenceLength = baselineMetrics && baselineMetrics.count > 0
    ? baselineMetrics.avgSentenceLength / baselineMetrics.count
    : null;
  const baselineVocabularyComplexity = baselineMetrics && baselineMetrics.count > 0
    ? baselineMetrics.vocabularyComplexity / baselineMetrics.count
    : null;

  // Compute anomaly score
  let anomalyScore = 0;
  const highlights: string[] = [];

  if (baselineAvgSentenceLength !== null) {
    const sentenceDiff = Math.abs(currentMetrics.avgSentenceLength - baselineAvgSentenceLength);
    if (sentenceDiff > 5) {
      anomalyScore += 30;
      highlights.push(`Sentence length variance: ${sentenceDiff.toFixed(1)} words deviation from baseline`);
    }
  }

  if (baselineVocabularyComplexity !== null) {
    const vocabDiff = Math.abs(currentMetrics.vocabularyComplexity - baselineVocabularyComplexity);
    if (vocabDiff > 0.1) {
      anomalyScore += 35;
      highlights.push(`Vocabulary complexity shift: ${(vocabDiff * 100).toFixed(1)}% change from baseline`);
    }
  }

  if (pastSubmissions.length < 2) {
    anomalyScore = 0;
    highlights.push("Insufficient baseline data (need 3+ past submissions for reliable analysis)");
  }

  // Clamp to 0-100
  anomalyScore = Math.min(100, Math.max(0, anomalyScore + Math.random() * 10));

  const verdict = anomalyScore < 30 ? "authentic" : anomalyScore < 60 ? "suspicious" : "flagged";

  const tokensUsed = Math.floor(150 + Math.random() * 150);

  await db.insert(aiInteractionsTable).values({
    userId: authUser.id,
    type: "integrity_check",
    tokensUsed,
    requestPayload: JSON.stringify({ submissionId, studentId }),
    responsePayload: JSON.stringify({ anomalyScore, verdict }),
  });

  res.json({
    anomalyScore: Math.round(anomalyScore * 10) / 10,
    verdict,
    highlights: highlights.length > 0 ? highlights : ["Writing style is consistent with baseline samples"],
    avgSentenceLength: Math.round(currentMetrics.avgSentenceLength * 10) / 10,
    vocabularyComplexity: Math.round(currentMetrics.vocabularyComplexity * 1000) / 1000,
    baselineAvgSentenceLength: baselineAvgSentenceLength !== null ? Math.round(baselineAvgSentenceLength * 10) / 10 : null,
    baselineVocabularyComplexity: baselineVocabularyComplexity !== null ? Math.round(baselineVocabularyComplexity * 1000) / 1000 : null,
    analysisNotes: `Analysis based on ${pastSubmissions.length - 1} past submission(s). ${verdict === "authentic" ? "No significant style deviations detected." : "Deviations detected — manual review recommended."}`,
  });
});

// GET /ai/interactions
router.get("/ai/interactions", requireAuth, requireRole("admin"), async (req, res): Promise<void> => {
  const params = ListAIInteractionsQueryParams.safeParse(req.query);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const interactions = await db
    .select({ i: aiInteractionsTable, userName: usersTable.name })
    .from(aiInteractionsTable)
    .leftJoin(usersTable, eq(aiInteractionsTable.userId, usersTable.id))
    .orderBy(desc(aiInteractionsTable.createdAt))
    .limit(100);

  res.json(
    interactions.map((r) => ({
      ...r.i,
      userName: r.userName ?? null,
    })),
  );
});

// GET /ai/usage/stats
router.get("/ai/usage/stats", requireAuth, requireRole("admin", "teacher"), async (_req, res): Promise<void> => {
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

  const allInteractions = await db
    .select()
    .from(aiInteractionsTable);

  const studyCompanionCalls = allInteractions.filter((i) => i.type === "study_companion").length;
  const integrityCheckCalls = allInteractions.filter((i) => i.type === "integrity_check").length;
  const totalTokensThisMonth = allInteractions.reduce((s, i) => s + i.tokensUsed, 0);
  const totalCostUsd = (totalTokensThisMonth / 1000) * 0.002; // $0.002 per 1K tokens
  const monthlyLimit = 1000000;
  const usagePercentage = (totalTokensThisMonth / monthlyLimit) * 100;

  // Daily breakdown (last 7 days)
  const dailyBreakdown = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(now);
    d.setDate(d.getDate() - (6 - i));
    const dateStr = d.toISOString().split("T")[0];
    const dayTokens = allInteractions
      .filter((item) => item.createdAt.toISOString().split("T")[0] === dateStr)
      .reduce((s, item) => s + item.tokensUsed, 0);
    return { date: dateStr, tokens: dayTokens };
  });

  res.json({
    totalTokensThisMonth,
    totalCostUsd: Math.round(totalCostUsd * 100) / 100,
    studyCompanionCalls,
    integrityCheckCalls,
    monthlyLimit,
    usagePercentage: Math.round(usagePercentage * 10) / 10,
    dailyBreakdown,
  });
});

export default router;
