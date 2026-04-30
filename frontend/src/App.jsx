import axios from "axios";
import { useMemo, useState } from "react";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "";

const electionSteps = [
  {
    id: "check",
    title: "Check Eligibility",
    summary: "Confirm age, citizenship, and address details before registration.",
    detail:
      "Most voters need valid identity details, the required age threshold, and proof of residence in their constituency.",
  },
  {
    id: "register",
    title: "Register to Vote",
    summary: "Submit voter enrollment details before the official deadline.",
    detail:
      "Registration windows usually close before polling day, so deadlines and document checks matter early.",
  },
  {
    id: "verify",
    title: "Verify Your Name",
    summary: "Search the final voter list and confirm booth details in advance.",
    detail:
      "Verifying your name early avoids last-minute confusion and helps you locate the correct polling station.",
  },
  {
    id: "vote",
    title: "Vote on Polling Day",
    summary: "Carry the accepted ID and follow booth guidance step by step.",
    detail:
      "Polling officers validate your identity, guide the process, and direct you to cast your vote securely.",
  },
];

const faqs = [
  "How do I register for voter ID?",
  "What documents are usually required for voting?",
  "How can I find my polling station?",
  "What happens if my name is missing from the voter list?",
];

const quickPrompts = [
  "Explain the election process in simple steps.",
  "What should a first-time voter do before polling day?",
  "Help me understand voter eligibility rules.",
  "Give me a checklist for election day.",
];

function App() {
  const [activeStep, setActiveStep] = useState(electionSteps[0].id);
  const [eligibility, setEligibility] = useState({
    age: "",
    citizen: "yes",
    registered: "no",
    idProof: "yes",
  });
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [chat, setChat] = useState([
    {
      role: "assistant",
      content:
        "I’m your election guide. Ask about voting steps, timelines, eligibility, or what to carry on polling day.",
    },
  ]);

  const selectedStep = useMemo(
    () => electionSteps.find((step) => step.id === activeStep),
    [activeStep]
  );

  const eligibilityResult = useMemo(() => {
    const age = Number(eligibility.age);
    if (!age) {
      return {
        tone: "text-slate-700",
        label: "Enter your age to estimate eligibility.",
      };
    }

    if (age < 18) {
      return {
        tone: "text-amber-700",
        label: "You are likely not eligible yet because the minimum voting age is usually 18+.",
      };
    }

    if (eligibility.citizen !== "yes") {
      return {
        tone: "text-amber-700",
        label: "Citizenship is usually required to vote, so please check the official rules for your region.",
      };
    }

    if (eligibility.registered !== "yes") {
      return {
        tone: "text-cyan-700",
        label: "You seem eligible, but you should complete voter registration before the deadline.",
      };
    }

    if (eligibility.idProof !== "yes") {
      return {
        tone: "text-amber-700",
        label: "You may still vote if alternative accepted documents are allowed, but verify the official list first.",
      };
    }

    return {
      tone: "text-green-700",
      label: "You appear ready to vote. Double-check your voter list entry and polling station before election day.",
    };
  }, [eligibility]);

  const sendMessage = async (promptText) => {
    const text = (promptText ?? message).trim();
    if (!text || loading) {
      return;
    }

    const nextChat = [...chat, { role: "user", content: text }];
    setChat(nextChat);
    setMessage("");
    setLoading(true);

    try {
      const response = await axios.post(`${API_BASE_URL}/api/chat`, {
        message: text,
      });

      setChat([
        ...nextChat,
        { role: "assistant", content: response.data.reply || "No reply received." },
      ]);
    } catch (error) {
      const fallback =
        error?.response?.data?.error ||
        (error?.request
          ? "The assistant could not reach the backend. Make sure the backend server is running on port 3000."
          : "The assistant could not respond right now. Please check the backend connection and API key.");

      setChat([...nextChat, { role: "assistant", content: fallback }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-mist bg-[length:36px_36px] bg-grid text-ink">
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
        <header className="overflow-hidden rounded-[2rem] bg-ink text-white shadow-panel">
          <div className="grid gap-10 px-6 py-10 sm:px-10 lg:grid-cols-[1.1fr_0.9fr] lg:px-12 lg:py-14">
            <div>
              <p className="mb-4 inline-flex rounded-full border border-white/20 bg-white/10 px-4 py-2 text-xs font-semibold uppercase tracking-[0.3em] text-cyan-200">
                VoteAssist
              </p>
              <h1 className="max-w-2xl font-display text-4xl font-semibold leading-tight sm:text-5xl">
                Election guidance that feels human, visual, and easy to follow.
              </h1>
              <p className="mt-5 max-w-2xl text-base leading-7 text-slate-300 sm:text-lg">
                Built for first-time voters, curious citizens, and anyone who wants a
                clearer path from registration to casting a vote.
              </p>
              <div className="mt-8 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() =>
                    document.getElementById("assistant-panel")?.scrollIntoView({ behavior: "smooth" })
                  }
                  className="rounded-full bg-signal px-5 py-3 font-semibold text-white transition hover:-translate-y-0.5"
                >
                  Ask the AI Assistant
                </button>
                <button
                  type="button"
                  onClick={() =>
                    document.getElementById("timeline-panel")?.scrollIntoView({ behavior: "smooth" })
                  }
                  className="rounded-full border border-white/20 px-5 py-3 font-semibold text-white/90 transition hover:bg-white/10"
                >
                  Explore the Process
                </button>
              </div>
            </div>

            <div className="rounded-[1.75rem] bg-white/10 p-5 backdrop-blur">
              <div className="grid gap-4 sm:grid-cols-2">
                <StatCard label="Core Experience" value="Interactive Timeline" accent="bg-cyan-400" />
                <StatCard label="Assistant Type" value="Gemini AI Guide" accent="bg-orange-400" />
                <StatCard label="Voter Support" value="Eligibility Checker" accent="bg-green-400" />
                <StatCard label="Hackathon Goal" value="Simple, Trusted Flow" accent="bg-violet-400" />
              </div>
              <div className="mt-5 rounded-2xl bg-white p-5 text-ink">
                <p className="text-sm font-semibold uppercase tracking-[0.25em] text-slate-500">
                  Today’s Quick Checklist
                </p>
                <ul className="mt-4 space-y-3 text-sm text-slate-700">
                  <li>Check whether you meet the age and citizenship requirement.</li>
                  <li>Register before the deadline and verify your entry in the voter list.</li>
                  <li>Keep your accepted ID and polling booth details ready.</li>
                </ul>
              </div>
            </div>
          </div>
        </header>

        <main className="mt-8 grid gap-8 lg:grid-cols-[1.05fr_0.95fr]">
          <section id="timeline-panel" className="rounded-[2rem] bg-white p-6 shadow-panel sm:p-8">
            <div className="flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold uppercase tracking-[0.25em] text-civic">
                  Election Journey
                </p>
                <h2 className="mt-2 font-display text-3xl font-semibold">
                  A step-by-step voting timeline
                </h2>
              </div>
            </div>

            <div className="mt-8 grid gap-4 md:grid-cols-2">
              {electionSteps.map((step, index) => (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => setActiveStep(step.id)}
                  className={`rounded-[1.5rem] border p-5 text-left transition ${
                    activeStep === step.id
                      ? "border-civic bg-cyan-50 shadow-lg"
                      : "border-slate-200 bg-white hover:-translate-y-1 hover:border-cyan-200"
                  }`}
                >
                  <span className="text-xs font-semibold uppercase tracking-[0.3em] text-slate-500">
                    Step {index + 1}
                  </span>
                  <h3 className="mt-3 font-display text-xl font-semibold">{step.title}</h3>
                  <p className="mt-2 text-sm leading-6 text-slate-600">{step.summary}</p>
                </button>
              ))}
            </div>

            <div className="mt-6 rounded-[1.75rem] bg-ink p-6 text-white">
              <p className="text-sm uppercase tracking-[0.25em] text-cyan-200">Focused Detail</p>
              <h3 className="mt-2 font-display text-2xl font-semibold">{selectedStep.title}</h3>
              <p className="mt-3 max-w-2xl leading-7 text-slate-300">{selectedStep.detail}</p>
            </div>
          </section>

          <section className="rounded-[2rem] bg-white p-6 shadow-panel sm:p-8">
            <p className="text-sm font-semibold uppercase tracking-[0.25em] text-signal">
              Quick Self-Check
            </p>
            <h2 className="mt-2 font-display text-3xl font-semibold">
              Eligibility snapshot
            </h2>
            <p className="mt-3 text-slate-600">
              This isn’t a legal decision tool, but it gives users a simple starting point before they ask the AI for more detail.
            </p>

            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              <label className="rounded-2xl border border-slate-200 p-4">
                <span className="text-sm font-medium text-slate-600">Your age</span>
                <input
                  type="number"
                  min="0"
                  value={eligibility.age}
                  onChange={(event) =>
                    setEligibility((current) => ({ ...current, age: event.target.value }))
                  }
                  className="mt-2 w-full rounded-xl border border-slate-200 px-4 py-3 outline-none ring-0 transition focus:border-civic"
                  placeholder="Enter age"
                />
              </label>

              <SelectField
                label="Citizen?"
                value={eligibility.citizen}
                onChange={(value) =>
                  setEligibility((current) => ({ ...current, citizen: value }))
                }
              />
              <SelectField
                label="Already registered?"
                value={eligibility.registered}
                onChange={(value) =>
                  setEligibility((current) => ({ ...current, registered: value }))
                }
              />
              <SelectField
                label="Accepted ID available?"
                value={eligibility.idProof}
                onChange={(value) =>
                  setEligibility((current) => ({ ...current, idProof: value }))
                }
              />
            </div>

            <div className="mt-6 rounded-[1.5rem] bg-amber-50 p-5">
              <p className={`text-sm font-semibold ${eligibilityResult.tone}`}>
                {eligibilityResult.label}
              </p>
            </div>

            <div className="mt-6 rounded-[1.75rem] bg-gradient-to-br from-cyan-50 via-white to-orange-50 p-5">
              <p className="text-sm font-semibold uppercase tracking-[0.25em] text-slate-500">
                Common Questions
              </p>
              <div className="mt-4 flex flex-wrap gap-3">
                {faqs.map((faq) => (
                  <button
                    key={faq}
                    type="button"
                    onClick={() => sendMessage(faq)}
                    className="rounded-full border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:border-civic hover:text-civic"
                  >
                    {faq}
                  </button>
                ))}
              </div>
            </div>
          </section>
        </main>

        <section
          id="assistant-panel"
          className="mt-8 grid gap-8 rounded-[2rem] bg-white p-6 shadow-panel lg:grid-cols-[0.8fr_1.2fr] sm:p-8"
        >
          <div className="rounded-[1.75rem] bg-gradient-to-br from-ink via-slate-900 to-civic p-6 text-white">
            <p className="text-sm font-semibold uppercase tracking-[0.25em] text-cyan-200">
              AI Assistant
            </p>
            <h2 className="mt-2 font-display text-3xl font-semibold">
              Ask election questions in plain language
            </h2>
            <p className="mt-4 leading-7 text-slate-300">
              The backend uses Gemini so the frontend stays fast while your API key remains protected on the server.
            </p>

            <div className="mt-6 space-y-3">
              {quickPrompts.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => sendMessage(prompt)}
                  className="block w-full rounded-2xl border border-white/15 bg-white/10 px-4 py-3 text-left text-sm text-white transition hover:bg-white/15"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>

          <div className="flex min-h-[32rem] flex-col rounded-[1.75rem] border border-slate-200 bg-slate-50">
            <div className="border-b border-slate-200 px-5 py-4">
              <p className="font-display text-xl font-semibold text-ink">Election Chat</p>
              <p className="text-sm text-slate-500">
                Get concise help about registration, timelines, voter lists, and polling day.
              </p>
            </div>

            <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5">
              {chat.map((entry, index) => (
                <div
                  key={`${entry.role}-${index}`}
                  className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-6 ${
                    entry.role === "user"
                      ? "ml-auto bg-ink text-white"
                      : "whitespace-pre-wrap bg-white text-slate-700 shadow-sm"
                  }`}
                >
                  {entry.content}
                </div>
              ))}
              {loading ? (
                <div className="max-w-[85%] whitespace-pre-wrap rounded-2xl bg-white px-4 py-3 text-sm text-slate-500 shadow-sm">
                  Gemini is preparing a response...
                </div>
              ) : null}
            </div>

            <div className="border-t border-slate-200 p-4">
              <div className="flex flex-col gap-3 sm:flex-row">
                <input
                  type="text"
                  value={message}
                  onChange={(event) => setMessage(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      sendMessage();
                    }
                  }}
                  placeholder="Ask about voting, registration, deadlines, or booth process"
                  className="flex-1 rounded-2xl border border-slate-200 bg-white px-4 py-3 outline-none transition focus:border-civic"
                />
                <button
                  type="button"
                  onClick={() => sendMessage()}
                  disabled={loading}
                  className="rounded-2xl bg-civic px-5 py-3 font-semibold text-white transition hover:bg-cyan-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {loading ? "Sending..." : "Send"}
                </button>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

function StatCard({ label, value, accent }) {
  return (
    <div className="rounded-2xl bg-white/10 p-4">
      <div className={`h-2 w-16 rounded-full ${accent}`} />
      <p className="mt-4 text-xs uppercase tracking-[0.25em] text-slate-300">{label}</p>
      <p className="mt-2 font-display text-xl font-semibold text-white">{value}</p>
    </div>
  );
}

function SelectField({ label, value, onChange }) {
  return (
    <label className="rounded-2xl border border-slate-200 p-4">
      <span className="text-sm font-medium text-slate-600">{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="mt-2 w-full rounded-xl border border-slate-200 bg-white px-4 py-3 outline-none transition focus:border-civic"
      >
        <option value="yes">Yes</option>
        <option value="no">No</option>
      </select>
    </label>
  );
}

export default App;
