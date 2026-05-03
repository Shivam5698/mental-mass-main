import {
  LayoutDashboard,
  TrendingUp,
  Award,
  Smile,
  Activity,
  Download,
  Loader2,
} from "lucide-react";
import { useState, useEffect, useRef } from "react";
import Navbar from "@/components/Navbar";
import Sidebar from "@/components/Sidebar";
import Footer from "@/components/Footer";
import {
  MoodTrendChart,
  EmotionPieChart,
  RiskDistributionChart,
} from "@/components/DashboardCharts";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { useGlobalSocket } from "@/hooks/useSocket";

interface JournalEntry {
  id: string;
  date: string;
  timestamp?: string;
  emotion: string;
  sentiment: string;
  score: number;
  riskLevel: "low" | "medium" | "high";
}

const SESSION_STORAGE_KEY = "mentalMassMonitorSessions";

const normalizeDashboardRiskLevel = (value: string) => {
  const lower = String(value).toLowerCase();
  if (lower.includes("high")) return "high";
  if (lower.includes("moderate") || lower.includes("medium")) return "medium";
  return "low";
};

const parseStoredSessions = (raw: string | null): JournalEntry[] => {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item: any) => ({
        id: String(item.id ?? item.timestamp ?? item.date ?? Math.random()),
        date: item.date ?? item.timestamp?.split("T")[0] ?? "",
        timestamp: item.timestamp,
        emotion: item.emotion ?? "neutral",
        sentiment: item.sentiment ?? "neutral",
        score: Number(item.score ?? 0),
        riskLevel: normalizeDashboardRiskLevel(item.riskLevel ?? item.risk_level ?? "low"),
      }))
      .sort(
        (a, b) =>
          new Date(b.timestamp || b.date).getTime() -
          new Date(a.timestamp || a.date).getTime(),
      );
  } catch (error) {
    console.error("Failed to parse dashboard storage data:", error);
    return [];
  }
};

const Dashboard = () => {
  const [exporting, setExporting] = useState(false);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState([
    {
      label: "Average Mood Score",
      value: "--",
      sub: "Loading...",
      icon: TrendingUp,
      color: "bg-primary/10 text-primary",
      trend: "up",
    },
    {
      label: "Risk Level",
      value: "--",
      sub: "Loading...",
      icon: Award,
      color: "bg-warning-soft text-warning",
      trend: "neutral",
    },
    {
      label: "Most Frequent Emotion",
      value: "--",
      sub: "Loading...",
      icon: Smile,
      color: "bg-success-soft text-success",
      trend: "up",
    },
    {
      label: "Total Sessions",
      value: "0",
      sub: "All time",
      icon: Activity,
      color: "bg-lavender-soft text-lavender",
      trend: "up",
    },
  ]);
  const [trendData, setTrendData] = useState<Array<{ day: string; score: number }>>([]);
  const [emotionData, setEmotionData] = useState<Array<{ name: string; value: number; color: string }>>([]);
  const [riskData, setRiskData] = useState<Array<{ range: string; count: number; fill: string }>>([]);
  const dashboardRef = useRef<HTMLDivElement>(null);
  const { toast } = useToast();

  // Initialize Socket.IO connection
  const socket = useGlobalSocket();

  useEffect(() => {
    fetchDashboardData();
  }, []);

  // Listen for real-time dashboard updates
  useEffect(() => {
    if (!socket) return;

    const handleDashboardUpdate = () => {
      fetchDashboardData();
    };

    const handleSessionCreated = () => {
      toast({
        title: "New Session",
        description: "Your latest analysis has been recorded",
      });
      fetchDashboardData();
    };

    const handleEmotionDetected = () => {
      fetchDashboardData();
    };

    socket.on("dashboard_update", handleDashboardUpdate);
    socket.on("session_created", handleSessionCreated);
    socket.on("emotion_detected", handleEmotionDetected);

    return () => {
      socket.off("dashboard_update", handleDashboardUpdate);
      socket.off("session_created", handleSessionCreated);
      socket.off("emotion_detected", handleEmotionDetected);
    };
  }, [socket, toast]);

  const fetchDashboardData = async () => {
    setLoading(true);
    const stored = localStorage.getItem(SESSION_STORAGE_KEY);
    const sessions = parseStoredSessions(stored) || [];

    if (sessions.length === 0) {
      setStats([
        {
          label: "Average Mood Score",
          value: "--",
          sub: "No data yet",
          icon: TrendingUp,
          color: "bg-primary/10 text-primary",
          trend: "up",
        },
        {
          label: "Risk Level",
          value: "--",
          sub: "No data yet",
          icon: Award,
          color: "bg-warning-soft text-warning",
          trend: "neutral",
        },
        {
          label: "Most Frequent Emotion",
          value: "--",
          sub: "No data yet",
          icon: Smile,
          color: "bg-success-soft text-success",
          trend: "up",
        },
        {
          label: "Total Sessions",
          value: "0",
          sub: "No sessions",
          icon: Activity,
          color: "bg-lavender-soft text-lavender",
          trend: "up",
        },
      ]);
      setTrendData([]);
      setEmotionData([]);
      setRiskData([]);
      setLoading(false);
      return;
    }

    updateDashboardStats(sessions);
    setLoading(false);
  };

  // Update dashboard statistics from sessions data
  const updateDashboardStats = (sessions: any[]) => {
    const safeSessions = Array.isArray(sessions) ? sessions : [];
    // Calculate statistics
    const avgScore = safeSessions.length > 0
      ? safeSessions.reduce((sum, s) => sum + Number(s?.score ?? 0), 0) / safeSessions.length
      : 0;
    
    // Get emotion distribution
    const emotionCounts: Record<string, number> = {};
    const emotionColors: Record<string, string> = {
      happy: "#22c55e",
      neutral: "#818cf8",
      sad: "#60a5fa",
      surprised: "#f59e0b",
      angry: "#ef4444",
      fear: "#ec4899",
      disgust: "#8b5cf6",
    };
    
    safeSessions.forEach(s => {
      const emotion = String(s?.emotion ?? "").toLowerCase();
      if (emotion) {
        emotionCounts[emotion] = (emotionCounts[emotion] || 0) + 1;
      }
    });
    
    const topEmotions = Object.entries(emotionCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5);
    
    const newEmotionData = topEmotions.map(([emotion, count]) => ({
      name: emotion.charAt(0).toUpperCase() + emotion.slice(1),
      value: count,
      color: emotionColors[emotion] || "#6366f1",
    }));
    
    // Get risk distribution
    const riskCounts = { low: 0, medium: 0, high: 0 };
    safeSessions.forEach(s => {
      const score = Number(s?.score ?? 0);
      if (score > 70) {
        riskCounts.low++;
      } else if (score >= 35) {
        riskCounts.medium++;
      } else {
        riskCounts.high++;
      }
    });
    
    const newRiskData = [
      { range: "Low (>70)", count: riskCounts.low, fill: "#22c55e" },
      { range: "Medium (35-70)", count: riskCounts.medium, fill: "#f59e0b" },
      { range: "High (<35)", count: riskCounts.high, fill: "#ef4444" },
    ];
    
    // Get last 7 days trend
    const last7Days = getLast7DaysTrend(sessions);
    
    // Update stats
    const mostFrequentEmotion = topEmotions[0]?.[0] || "Not Available";
    const riskLevel = avgScore > 70 ? "Low" : avgScore >= 35 ? "Moderate" : "High";
    
    setStats([
      {
        label: "Average Mood Score",
        value: avgScore.toFixed(1),
        sub: `Across ${safeSessions.length} sessions`,
        icon: TrendingUp,
        color: "bg-primary/10 text-primary",
        trend: "up",
      },
      {
        label: "Risk Level",
        value: riskLevel,
        sub: "Based on avg score",
        icon: Award,
        color: riskLevel === "High" ? "bg-danger-soft text-danger" : "bg-warning-soft text-warning",
        trend: "neutral",
      },
      {
        label: "Most Frequent Emotion",
        value: mostFrequentEmotion.charAt(0).toUpperCase() + mostFrequentEmotion.slice(1),
        sub: `${topEmotions[0]?.[1] || 0} occurrences`,
        icon: Smile,
        color: "bg-success-soft text-success",
        trend: "up",
      },
      {
        label: "Total Sessions",
        value: safeSessions.length.toString(),
        sub: "All time",
        icon: Activity,
        color: "bg-lavender-soft text-lavender",
        trend: "up",
      },
    ]);
    
    setTrendData(last7Days);
    setEmotionData(newEmotionData.length > 0 ? newEmotionData : []);
    setRiskData(newRiskData);
  };

  const getLast7DaysTrend = (sessions: any[]) => {
    const safeSessions = Array.isArray(sessions) ? sessions : [];
    const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    const dayScores: Record<string, number[]> = {};
    
    safeSessions.forEach(s => {
      const rawTimestamp = typeof s?.timestamp === "string" ? s.timestamp : String(s?.date ?? "");
      if (!rawTimestamp) return;
      const date = new Date(rawTimestamp);
      if (isNaN(date.getTime())) return;
      const dayOfWeek = days[date.getDay()];
      if (!dayOfWeek) return;
      if (!dayScores[dayOfWeek]) dayScores[dayOfWeek] = [];
      const score = Number(s?.mood_score ?? s?.score ?? 0);
      if (!Number.isNaN(score)) {
        dayScores[dayOfWeek].push(score);
      }
    });
    
    return days.map(day => ({
      day,
      score: dayScores[day]?.length > 0 
        ? Math.round(dayScores[day].reduce((a, b) => a + b) / dayScores[day].length)
        : 50,
    }));
  };

  const handleExport = async () => {
    try {
      setExporting(true);
      
      // Create a new window for printing
      const printWindow = window.open("", "", "height=800,width=1000");
      if (!printWindow) {
        throw new Error("Failed to open print window");
      }

      const reportDate = new Date().toLocaleDateString("en-US", {
        year: "numeric",
        month: "long",
        day: "numeric",
      });

      const htmlContent = `
        <!DOCTYPE html>
        <html>
        <head>
          <title>Mental Mass Wellness Report</title>
          <style>
            * { margin: 0; padding: 0; box-sizing: border-box; }
            body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif; line-height: 1.6; color: #1f2937; }
            .container { max-width: 800px; margin: 0 auto; padding: 40px 20px; }
            .header { text-align: center; margin-bottom: 40px; border-bottom: 2px solid #e5e7eb; padding-bottom: 20px; }
            .header h1 { font-size: 28px; font-weight: bold; color: #1f2937; margin-bottom: 5px; }
            .header p { color: #6b7280; font-size: 14px; }
            .date { color: #9ca3af; font-size: 12px; margin-top: 10px; }
            .stats-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 20px; margin-bottom: 30px; }
            .stat-card { border: 1px solid #e5e7eb; border-radius: 8px; padding: 20px; background-color: #f9fafb; }
            .stat-label { color: #6b7280; font-size: 12px; text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 8px; font-weight: 600; }
            .stat-value { font-size: 24px; font-weight: bold; color: #1f2937; margin-bottom: 5px; }
            .stat-sub { font-size: 13px; color: #9ca3af; }
            .section { margin-bottom: 30px; }
            .section-title { font-size: 18px; font-weight: 600; color: #1f2937; margin-bottom: 15px; }
            .chart-placeholder { height: 200px; background-color: #f3f4f6; border: 1px solid #e5e7eb; border-radius: 6px; display: flex; align-items: center; justify-content: center; color: #9ca3af; font-size: 14px; }
            .footer { text-align: center; margin-top: 40px; padding-top: 20px; border-top: 1px solid #e5e7eb; color: #9ca3af; font-size: 12px; }
            @media print { body { margin: 0; padding: 0; } .container { padding: 20px; } }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1>Wellness Report</h1>
              <p>Mental Mass Analytics</p>
              <div class="date">Generated on ${reportDate}</div>
            </div>

            <div class="stats-grid">
              ${stats
                .map(
                  (s) => `
                <div class="stat-card">
                  <div class="stat-label">${s.label}</div>
                  <div class="stat-value">${s.value}</div>
                  <div class="stat-sub">${s.sub}</div>
                </div>
              `
                )
                .join("")}
            </div>

            <div class="section">
              <div class="section-title">Mood Trend (Last 7 Days)</div>
              <div class="chart-placeholder">Chart data not available in PDF preview</div>
            </div>

            <div class="section">
              <div class="section-title">Emotion Distribution</div>
              <div class="chart-placeholder">
                ${
                  emotionData.length > 0
                    ? emotionData.map((e) => `<div>${e.name}: ${e.value}</div>`).join("")
                    : "No emotion data available"
                }
              </div>
            </div>

            <div class="section">
              <div class="section-title">Risk Level Distribution</div>
              <div class="chart-placeholder">
                ${
                  riskData.length > 0
                    ? riskData.map((r) => `<div>${r.range}: ${r.count}</div>`).join("")
                    : "No risk data available"
                }
              </div>
            </div>

            <div class="footer">
              <p>This report is generated from your wellness data. Please consult with a healthcare professional for medical advice.</p>
            </div>
          </div>
        </body>
        </html>
      `;

      printWindow.document.write(htmlContent);
      printWindow.document.close();

      // Trigger print dialog
      setTimeout(() => {
        printWindow.print();
        printWindow.close();
      }, 500);

      toast({
        title: "Report Ready",
        description: "Your wellness report is ready to download or print.",
      });
    } catch (error) {
      console.error("Failed to export report:", error);
      toast({
        title: "Export Failed",
        description: "Could not generate your wellness report. Please try again.",
        variant: "destructive",
      });
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="flex min-h-screen bg-background">
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0">
        <Navbar />
        <main ref={dashboardRef} className="flex-1 p-6 max-w-6xl w-full mx-auto">
          {/* Header */}
          <div className="flex items-center justify-between mb-8 animate-fade-in-up">
            <div>
              <div className="flex items-center gap-3 mb-1">
                <div className="w-9 h-9 rounded-xl gradient-primary flex items-center justify-center">
                  <LayoutDashboard className="w-5 h-5 text-primary-foreground" />
                </div>
                <h1 className="text-3xl font-display font-bold">
                  Analytics Dashboard
                </h1>
              </div>
              <p className="text-muted-foreground ml-12">
                Your wellness journey at a glance
              </p>
            </div>
            <Button
              className="btn-primary gap-2"
              onClick={handleExport}
              disabled={exporting}
            >
              {exporting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" /> Exporting...
                </>
              ) : (
                <>
                  <Download className="w-4 h-4" /> Export PDF
                </>
              )}
            </Button>
          </div>

          {/* Stats */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
            {stats.map((s, i) => (
              <div
                key={s.label}
                className="stat-card p-4 animate-fade-in-up"
                style={{ animationDelay: `${i * 80}ms` }}
              >
                <div
                  className={`w-9 h-9 rounded-xl ${s.color} flex items-center justify-center mb-3`}
                >
                  <s.icon className="w-5 h-5" />
                </div>
                <p className="text-2xl font-display font-bold">{s.value}</p>
                <p className="text-xs text-muted-foreground mt-1">{s.label}</p>
                <p className="text-xs text-success font-medium mt-0.5">
                  {s.sub}
                </p>
              </div>
            ))}
          </div>

          {/* Charts */}
          <div className="grid lg:grid-cols-2 gap-6 mb-6">
            <div
              className="glass-card p-5 animate-fade-in-up"
              style={{ animationDelay: "320ms" }}
            >
              <h3 className="font-display font-semibold mb-4 flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-primary" /> Mood Trend (7
                Days)
              </h3>
              {loading ? (
                <div className="h-[220px] flex items-center justify-center text-muted-foreground">
                  <Loader2 className="w-5 h-5 animate-spin mr-2" /> Loading...
                </div>
              ) : (
                <MoodTrendChart data={trendData} />
              )}
            </div>
            <div
              className="glass-card p-5 animate-fade-in-up"
              style={{ animationDelay: "400ms" }}
            >
              <h3 className="font-display font-semibold mb-4 flex items-center gap-2">
                <Smile className="w-4 h-4 text-lavender" /> Emotion Distribution
              </h3>
              {loading ? (
                <div className="h-[220px] flex items-center justify-center text-muted-foreground">
                  <Loader2 className="w-5 h-5 animate-spin mr-2" /> Loading...
                </div>
              ) : (
                <EmotionPieChart data={emotionData} />
              )}
            </div>
          </div>

          <div
            className="glass-card p-5 animate-fade-in-up"
            style={{ animationDelay: "480ms" }}
          >
            <h3 className="font-display font-semibold mb-4 flex items-center gap-2">
              <Activity className="w-4 h-4 text-warning" /> Risk Level
              Distribution
            </h3>
            {loading ? (
              <div className="h-[180px] flex items-center justify-center text-muted-foreground">
                <Loader2 className="w-5 h-5 animate-spin mr-2" /> Loading...
              </div>
            ) : (
              <RiskDistributionChart data={riskData} />
            )}
          </div>
        </main>
        <Footer />
      </div>
    </div>
  );
};

export default Dashboard;
