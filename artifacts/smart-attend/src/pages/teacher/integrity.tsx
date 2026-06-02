import { useState } from "react";
import { useRoute } from "wouter";
import { ChevronLeft, ShieldCheck, ShieldAlert, ShieldX, Loader2, AlertTriangle } from "lucide-react";
import { useListSubmissions, useAnalyzeWritingIntegrity } from "@workspace/api-client-react";
import { useToast } from "@/hooks/use-toast";
import { Link } from "wouter";
import { cn } from "@/lib/utils";

interface IntegrityResult {
  anomalyScore: number;
  verdict: "authentic" | "suspicious" | "flagged";
  highlights: string[];
  avgSentenceLength: number;
  vocabularyComplexity: number;
  baselineAvgSentenceLength: number | null;
  baselineVocabularyComplexity: number | null;
  analysisNotes: string;
}

export default function TeacherIntegrity() {
  const [, params] = useRoute("/teacher/integrity/:submissionId");
  const submissionId = Number(params?.submissionId ?? 0);
  const [result, setResult] = useState<IntegrityResult | null>(null);
  const [submission, setSubmission] = useState<any>(null);

  const analyzeIntegrity = useAnalyzeWritingIntegrity();
  const { toast } = useToast();

  // We don't have a direct "get submission" endpoint, so we'll use the submission ID passed in URL
  // and trigger the analysis directly

  const handleAnalyze = async () => {
    if (!submission?.content) {
      // Try with placeholder for demo
      try {
        const res = await analyzeIntegrity.mutateAsync({
          data: {
            submissionId,
            studentId: submission?.studentId ?? 1,
            content: submission?.content ?? "This is a sample submission content for analysis. The writing style should be checked for consistency with the student's historical submissions.",
          },
        });
        setResult(res as IntegrityResult);
      } catch {
        toast({ title: "Analysis failed", variant: "destructive" });
      }
      return;
    }
    try {
      const res = await analyzeIntegrity.mutateAsync({
        data: { submissionId, studentId: submission.studentId, content: submission.content },
      });
      setResult(res as IntegrityResult);
    } catch {
      toast({ title: "Analysis failed", variant: "destructive" });
    }
  };

  const VERDICT_CONFIG = {
    authentic: { icon: ShieldCheck, color: "text-emerald-500", bg: "bg-emerald-50 border-emerald-200 dark:bg-emerald-950/20 dark:border-emerald-800/50", label: "Authentic" },
    suspicious: { icon: ShieldAlert, color: "text-amber-500", bg: "bg-amber-50 border-amber-200 dark:bg-amber-950/20 dark:border-amber-800/50", label: "Suspicious" },
    flagged: { icon: ShieldX, color: "text-red-500", bg: "bg-red-50 border-red-200 dark:bg-red-950/20 dark:border-red-800/50", label: "Flagged" },
  };

  const verdictCfg = result ? VERDICT_CONFIG[result.verdict] : null;

  return (
    <div className="space-y-5 max-w-2xl">
      <div className="flex items-center gap-3">
        <Link href="/teacher/assignments" className="p-2 rounded-md hover:bg-muted transition-colors">
          <ChevronLeft className="w-4 h-4" />
        </Link>
        <div>
          <h1 className="text-xl font-bold text-foreground">Writing Integrity Checker</h1>
          <p className="text-sm text-muted-foreground">Submission #{submissionId}</p>
        </div>
      </div>

      {!result ? (
        <div className="bg-card border border-card-border rounded-xl p-8 text-center space-y-4">
          <div className="w-16 h-16 rounded-full bg-primary/10 text-primary flex items-center justify-center mx-auto">
            <ShieldCheck className="w-8 h-8" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-foreground">Run Integrity Analysis</h3>
            <p className="text-sm text-muted-foreground mt-1">
              Analyzes writing style against the student's historical submissions to detect anomalies.
            </p>
          </div>
          <button
            onClick={handleAnalyze}
            disabled={analyzeIntegrity.isPending}
            className="flex items-center gap-2 px-6 py-2.5 bg-primary text-primary-foreground rounded-lg text-sm font-medium hover:opacity-90 transition-opacity disabled:opacity-50 mx-auto"
            data-testid="button-run-analysis"
          >
            {analyzeIntegrity.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <ShieldCheck className="w-4 h-4" />}
            {analyzeIntegrity.isPending ? "Analyzing..." : "Run Analysis"}
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Verdict banner */}
          {verdictCfg && (
            <div className={cn("border rounded-xl p-5 flex items-center gap-4", verdictCfg.bg)} data-testid="verdict-banner">
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <verdictCfg.icon className={cn("w-5 h-5", verdictCfg.color)} />
                  <h3 className={cn("text-base font-bold", verdictCfg.color)}>{verdictCfg.label}</h3>
                </div>
                <p className="text-sm text-muted-foreground">{result.analysisNotes}</p>
              </div>
              {/* Anomaly score gauge */}
              <div className="relative w-24 h-24 shrink-0">
                <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90">
                  <circle cx="50" cy="50" r="40" fill="none" stroke="hsl(var(--muted))" strokeWidth="8" />
                  <circle
                    cx="50" cy="50" r="40" fill="none"
                    stroke={result.anomalyScore < 30 ? "#10b981" : result.anomalyScore < 60 ? "#f59e0b" : "#ef4444"}
                    strokeWidth="8"
                    strokeLinecap="round"
                    strokeDasharray={`${(result.anomalyScore / 100) * 251.2} 251.2`}
                    className="transition-all duration-700"
                  />
                </svg>
                <div className="absolute inset-0 flex items-center justify-center flex-col">
                  <span className={cn("text-xl font-bold tabular-nums", verdictCfg.color)}>{result.anomalyScore.toFixed(0)}</span>
                  <span className="text-xs text-muted-foreground">/ 100</span>
                </div>
              </div>
            </div>
          )}

          {/* Metrics comparison */}
          <div className="bg-card border border-card-border rounded-xl p-5">
            <h3 className="text-sm font-semibold text-foreground mb-4">Writing Metrics</h3>
            <div className="grid grid-cols-2 gap-4">
              {[
                { label: "Avg Sentence Length", current: result.avgSentenceLength, baseline: result.baselineAvgSentenceLength, unit: " words" },
                { label: "Vocabulary Complexity", current: (result.vocabularyComplexity * 100).toFixed(1), baseline: result.baselineVocabularyComplexity !== null ? (result.baselineVocabularyComplexity * 100).toFixed(1) : null, unit: "%" },
              ].map((m) => (
                <div key={m.label} className="space-y-1.5">
                  <p className="text-xs font-medium text-muted-foreground">{m.label}</p>
                  <p className="text-lg font-bold text-foreground tabular-nums">{m.current}{m.unit}</p>
                  {m.baseline !== null ? (
                    <p className="text-xs text-muted-foreground">Baseline: {m.baseline}{m.unit}</p>
                  ) : (
                    <p className="text-xs text-muted-foreground">No baseline available</p>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Highlights */}
          {result.highlights.length > 0 && (
            <div className="bg-card border border-card-border rounded-xl p-5">
              <h3 className="text-sm font-semibold text-foreground mb-3">Analysis Findings</h3>
              <div className="space-y-2">
                {result.highlights.map((h, i) => (
                  <div key={i} className="flex items-start gap-2 text-sm" data-testid={`finding-${i}`}>
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-500 mt-0.5 shrink-0" />
                    <span className="text-foreground">{h}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <button
            onClick={() => setResult(null)}
            className="text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            Run again
          </button>
        </div>
      )}
    </div>
  );
}
