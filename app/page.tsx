"use client";
import { useState } from "react";

export default function Home() {
  const [status, setStatus] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [received, setReceived] = useState(0);

  async function handleExport() {
    setStatus("loading");
    setReceived(0);

    try {
      const res = await fetch("/api/export");
      if (!res.ok || !res.body) throw new Error("Erreur serveur");

      const reader = res.body.getReader();
      let total = 0;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value?.length ?? 0;
        setReceived(total);
      }

      // Relancer le téléchargement via un lien
      const a = document.createElement("a");
      a.href = "/api/export";
      a.download = "events.csv";
      a.click();

      setStatus("done");
    } catch (e) {
      console.error(e);
      setStatus("error");
    }
  }

  const mb = (received / 1024 / 1024).toFixed(2);

  return (
    <div style={styles.container}>
      <div style={styles.card}>
        <h1 style={styles.title}>📦 Export 2M Rows</h1>
        <p style={styles.subtitle}>Streaming CSV depuis PostgreSQL</p>

        <button
          onClick={handleExport}
          disabled={status === "loading"}
          style={{
            ...styles.button,
            ...(status === "loading" ? styles.buttonDisabled : {}),
          }}
        >
          {status === "loading" ? "⏳ Export en cours..." : "⬇️ Télécharger CSV"}
        </button>

        {status === "loading" && (
          <div style={styles.progress}>
            <div style={styles.spinner} />
            <span style={styles.progressText}>{mb} MB reçus...</span>
          </div>
        )}

        {status === "done" && (
          <p style={styles.success}>✅ Export terminé — {mb} MB</p>
        )}

        {status === "error" && (
          <p style={styles.error}>❌ Erreur lors de l'export</p>
        )}
      </div>

      <style>{`
        @keyframes spin {
          to { transform: rotate(360deg); }
        }
      `}</style>
    </div>
  );
}

const styles: Record<string, React.CSSProperties> = {
  container: {
    minHeight: "100vh",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "#0f172a",
    fontFamily: "system-ui, sans-serif",
  },
  card: {
    background: "#1e293b",
    border: "1px solid #334155",
    borderRadius: 16,
    padding: "48px 56px",
    textAlign: "center",
    boxShadow: "0 25px 50px rgba(0,0,0,0.5)",
    minWidth: 360,
  },
  title: {
    color: "#f1f5f9",
    fontSize: 28,
    margin: "0 0 8px",
  },
  subtitle: {
    color: "#94a3b8",
    fontSize: 14,
    margin: "0 0 36px",
  },
  button: {
    background: "#3b82f6",
    color: "#fff",
    border: "none",
    borderRadius: 10,
    padding: "14px 32px",
    fontSize: 16,
    fontWeight: 600,
    cursor: "pointer",
    transition: "background 0.2s",
  },
  buttonDisabled: {
    background: "#475569",
    cursor: "not-allowed",
  },
  progress: {
    marginTop: 24,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
  },
  spinner: {
    width: 18,
    height: 18,
    border: "2px solid #475569",
    borderTop: "2px solid #3b82f6",
    borderRadius: "50%",
    animation: "spin 0.8s linear infinite",
  },
  progressText: {
    color: "#94a3b8",
    fontSize: 14,
  },
  success: {
    marginTop: 20,
    color: "#4ade80",
    fontWeight: 600,
  },
  error: {
    marginTop: 20,
    color: "#f87171",
    fontWeight: 600,
  },
};