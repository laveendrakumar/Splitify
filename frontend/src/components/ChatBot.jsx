import { useEffect, useRef, useState } from "react";
import { api } from "../api/client";
import { useAuth } from "../context/AuthContext";

const money = (v) => "₹" + Math.abs(Math.round(v)).toLocaleString("en-IN");

const MODES = [
  { id: "equal", label: "Equally" },
  { id: "ratio", label: "By ratio" },
  { id: "percent", label: "By percent" },
  { id: "amount", label: "Exact amounts" },
];

export default function ChatBot() {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [step, setStep] = useState("idle");
  const [widget, setWidget] = useState("suggestions");
  const [draft, setDraft] = useState({});
  const [people, setPeople] = useState([]);
  const [picked, setPicked] = useState([]);
  const [values, setValues] = useState({});
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [smart, setSmart] = useState(false);
  const endRef = useRef(null);

  const say = (from, body) =>
    setMessages((m) => [...m, { from, body, id: Date.now() + Math.random() }]);
  const bot = (body) => say("bot", body);
  const me = (body) => say("user", body);

  useEffect(() => {
    if (!open || messages.length > 0) return;
    bot(
      `Hi ${user?.name?.split(" ")[0] || "there"}. How can I help you today?`,
    );
    api
      .get("/chat/status")
      .then((d) => setSmart(!!d.enabled))
      .catch(() => setSmart(false));
  }, [open]);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, widget]);

  if (!user) return null;

  const reset = () => {
    setStep("idle");
    setWidget("suggestions");
    setDraft({});
    setPicked([]);
    setValues({});
  };

  const startGroupFlow = async () => {
    setStep("groupName");
    setWidget(null);
    bot("Sure. What should the group be called?");
  };

  const showBalance = async () => {
    setBusy(true);
    try {
      const d = await api.get("/settlements/suggestions");
      if (d.balance === 0)
        bot("You are all settled. Nobody owes you and you owe nobody.");
      else if (d.balance < 0)
        bot(
          `You owe ${money(d.balance)} overall across ${d.youPay.length} people.`,
        );
      else bot(`You are owed ${money(d.balance)} overall.`);
    } catch (e) {
      bot(`I could not fetch that: ${e.message}`);
    } finally {
      setBusy(false);
      setWidget("suggestions");
    }
  };

  const loadPeople = async () => {
    setBusy(true);
    try {
      const list = await api.get("/users");
      setPeople(list.filter((p) => p.id !== user.id));
      setStep("members");
      setWidget("users");
      bot("Who should be in this group? Pick everyone who shares the cost.");
    } catch (e) {
      bot(`I could not load the user list: ${e.message}`);
      reset();
    } finally {
      setBusy(false);
    }
  };

  const confirmMembers = () => {
    if (picked.length === 0) return;
    const names = people
      .filter((p) => picked.includes(p.id))
      .map((p) => p.name);
    me(names.join(", "));
    setDraft((d) => ({ ...d, members: picked }));
    setStep("amount");
    setWidget(null);
    bot(
      `Added you plus ${names.length} ${names.length === 1 ? "person" : "people"}. What amount are we splitting?`,
    );
  };

  const chooseMode = (mode) => {
    me(MODES.find((m) => m.id === mode).label);
    applyMode(mode, draft);
  };

  const applyMode = (mode, base) => {
    setDraft({ ...base, mode });

    if (mode === "equal") return finish({ ...base, mode });

    const seed = {};
    const all = [user.id, ...base.members];
    all.forEach((id) => {
      seed[id] =
        mode === "ratio"
          ? 1
          : mode === "percent"
            ? Math.floor(100 / all.length)
            : 0;
    });
    setValues(seed);
    setDraft({ ...base, mode });
    setStep("values");
    setWidget("values");
    bot(
      mode === "ratio"
        ? "Set a share for each person. Two shares means that person pays twice as much as someone on one."
        : mode === "percent"
          ? "Set each percentage. They need to add up to 100."
          : "Enter each amount. They need to add up to the total.",
    );
  };

  const finish = async (d) => {
    setBusy(true);
    setWidget(null);
    try {
      const group = await api.post("/groups", {
        name: d.name,
        members: d.members,
      });
      const all = [user.id, ...d.members];

      const members = all.map((id) => ({
        user: id,
        ratio: d.mode === "ratio" ? Number(values[id] || 1) : 1,
        percent: d.mode === "percent" ? Number(values[id] || 0) : 0,
        amount: d.mode === "amount" ? Number(values[id] || 0) : 0,
      }));

      await api.post("/expenses", {
        group: group.id || group._id,
        description: d.description,
        amount: d.amount,
        paidBy: user.id,
        splitMode: d.mode,
        members,
      });

      bot(
        `Done. "${d.name}" is created with ${money(d.amount)} for ${d.description}, split ${MODES.find((m) => m.id === d.mode).label.toLowerCase()} between ${all.length} people.`,
      );
      bot("You can open it from your dashboard. Anything else?");
      reset();
    } catch (e) {
      bot(`That did not go through: ${e.message}`);
      setStep("idle");
      setWidget("suggestions");
    } finally {
      setBusy(false);
    }
  };

  const confirmValues = () => {
    const all = [user.id, ...draft.members];
    const total = all.reduce((t, id) => t + Number(values[id] || 0), 0);

    if (draft.mode === "percent" && Math.round(total) !== 100) {
      bot(`Those add up to ${total}%. They need to make 100.`);
      return;
    }
    if (draft.mode === "amount" && total !== draft.amount) {
      bot(`Those add up to ${money(total)}, not ${money(draft.amount)}.`);
      return;
    }
    if (draft.mode === "ratio" && total <= 0) {
      bot("At least one person needs a share above zero.");
      return;
    }

    me(all.map((id) => values[id]).join(draft.mode === "ratio" ? " : " : ", "));
    finish(draft);
  };

  const submitText = () => {
    const value = text.trim();
    if (!value || busy) return;
    me(value);
    setText("");

    if (step === "groupName") {
      setDraft((d) => ({ ...d, name: value }));
      bot(`Got it, "${value}".`);
      loadPeople();
      return;
    }

    if (step === "amount") {
      const amount = Math.round(Number(value.replace(/[^0-9.]/g, "")));
      if (!amount || amount < 1) {
        bot("I need a number there. Something like 2400.");
        return;
      }
      setDraft((d) => ({ ...d, amount }));
      setStep("description");
      bot(`${money(amount)} it is. What was it for?`);
      return;
    }

    if (step === "description") {
      setDraft((d) => ({ ...d, description: value }));
      setStep("splitMode");
      setWidget("modes");
      bot("How should I split it?");
      return;
    }

    if (smart) return understand(value);
    return keywordRoute(value);
  };

  const keywordRoute = (value) => {
    const lower = value.toLowerCase();
    if (
      lower.includes("group") ||
      lower.includes("split") ||
      lower.includes("expense")
    )
      return startGroupFlow();
    if (lower.includes("balance") || lower.includes("owe"))
      return showBalance();

    bot(
      "I can create a group and split an expense, or check your balance. Which one?",
    );
    setWidget("suggestions");
  };

  const understand = async (value) => {
    setBusy(true);
    setWidget(null);
    try {
      const r = await api.post("/chat", { message: value });
      const f = r.fields || {};
      if (r.reply) bot(r.reply);

      if (r.intent === "check_balance") return showBalance();

      if (r.intent === "list_groups") {
        const groups = await api.get("/groups");
        bot(
          groups.length
            ? `You are in ${groups.length} ${groups.length === 1 ? "group" : "groups"}: ${groups.map((g) => g.name).join(", ")}.`
            : "You are not in any groups yet. Want me to create one?",
        );
        setWidget("suggestions");
        return;
      }

      if (r.intent !== "create_group") {
        setWidget("suggestions");
        return;
      }

      const next = {
        name: f.groupName || null,
        members: f.memberIds || [],
        amount: f.amount || null,
        description: f.description || null,
        mode: f.splitMode || null,
      };
      setDraft(next);

      const list = await api.get("/users");
      const others = list.filter((p) => p.id !== user.id);
      setPeople(others);

      if (!next.name) {
        setStep("groupName");
        bot("What should the group be called?");
        return;
      }
      if (next.members.length === 0) {
        setPicked([]);
        setStep("members");
        setWidget("users");
        bot("Who is in it?");
        return;
      }
      if (!next.amount) {
        setStep("amount");
        bot("What amount are we splitting?");
        return;
      }
      if (!next.description) {
        setStep("description");
        bot("What was it for?");
        return;
      }
      if (!next.mode) {
        setStep("splitMode");
        setWidget("modes");
        bot("How should I split it?");
        return;
      }

      applyMode(next.mode, next);
    } catch (e) {
      bot(`I could not work that out: ${e.message}`);
      setWidget("suggestions");
    } finally {
      setBusy(false);
    }
  };

  const inputHint =
    step === "groupName"
      ? "Group name"
      : step === "amount"
        ? "Amount in rupees"
        : step === "description"
          ? "What was it for?"
          : "Type a message";

  const inputDisabled =
    busy || ["members", "splitMode", "values"].includes(step);

  return (
    <>
      <button
        className="chat-fab"
        onClick={() => setOpen((o) => !o)}
        aria-label={open ? "Close assistant" : "Open assistant"}
      >
        <i
          className={open ? "ti ti-x" : "ti ti-message-circle"}
          aria-hidden="true"
        />
      </button>

      {open && (
        <div
          className="chat-panel"
          role="dialog"
          aria-label="Splitly assistant"
        >
          <div className="chat-head">
            <span className="chat-dot" />
            <span style={{ flex: 1, fontWeight: 500 }}>Assistant</span>
            <button
              className="chat-reset"
              onClick={() => {
                setMessages([]);
                reset();
                bot("Starting over. How can I help?");
              }}
            >
              Restart
            </button>
          </div>

          <div className="chat-body">
            {messages.map((m) => (
              <div
                key={m.id}
                className={m.from === "bot" ? "bubble bot" : "bubble me"}
              >
                {m.body}
              </div>
            ))}

            {widget === "suggestions" && !busy && (
              <div className="chips">
                <button
                  onClick={() => {
                    me("Create a group");
                    startGroupFlow();
                  }}
                >
                  Create a group
                </button>
                <button
                  onClick={() => {
                    me("What do I owe?");
                    showBalance();
                  }}
                >
                  Check my balance
                </button>
                {smart && (
                  <span className="chat-note">
                    Or describe it in your own words.
                  </span>
                )}
              </div>
            )}

            {widget === "users" && (
              <div className="chat-card">
                {people.length === 0 && (
                  <p className="chat-note">
                    No other users have signed up yet.
                  </p>
                )}
                {people.map((p) => {
                  const on = picked.includes(p.id);
                  return (
                    <button
                      key={p.id}
                      className={on ? "pick on" : "pick"}
                      onClick={() =>
                        setPicked(
                          on
                            ? picked.filter((x) => x !== p.id)
                            : [...picked, p.id],
                        )
                      }
                    >
                      <i
                        className={on ? "ti ti-square-check" : "ti ti-square"}
                        aria-hidden="true"
                      />
                      {p.name}
                    </button>
                  );
                })}
                <button
                  className="chat-go"
                  onClick={confirmMembers}
                  disabled={picked.length === 0}
                >
                  Add {picked.length || ""}{" "}
                  {picked.length === 1 ? "person" : "people"}
                </button>
              </div>
            )}

            {widget === "modes" && (
              <div className="chips">
                {MODES.map((m) => (
                  <button key={m.id} onClick={() => chooseMode(m.id)}>
                    {m.label}
                  </button>
                ))}
              </div>
            )}

            {widget === "values" && (
              <div className="chat-card">
                {[user.id, ...draft.members].map((id) => {
                  const label =
                    id === user.id
                      ? "You"
                      : people.find((p) => p.id === id)?.name || "Member";
                  return (
                    <div key={id} className="value-row">
                      <span>{label}</span>
                      <input
                        type="number"
                        min="0"
                        value={values[id] ?? 0}
                        onChange={(e) =>
                          setValues({
                            ...values,
                            [id]: Math.max(0, Number(e.target.value) || 0),
                          })
                        }
                        aria-label={`${draft.mode} for ${label}`}
                      />
                      <span className="unit">
                        {draft.mode === "ratio"
                          ? "x"
                          : draft.mode === "percent"
                            ? "%"
                            : "₹"}
                      </span>
                    </div>
                  );
                })}
                <button className="chat-go" onClick={confirmValues}>
                  Confirm split
                </button>
              </div>
            )}

            {busy && <div className="bubble bot typing">Working on it…</div>}
            <div ref={endRef} />
          </div>

          <div className="chat-foot">
            <input
              value={text}
              onChange={(e) => setText(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && submitText()}
              placeholder={inputHint}
              disabled={inputDisabled}
              aria-label="Message the assistant"
            />
            <button
              className="chat-send"
              onClick={submitText}
              disabled={inputDisabled}
              aria-label="Send"
            >
              <i className="ti ti-send" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </>
  );
}
