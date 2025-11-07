"use client";

import { useMemo, useState } from "react";
import { addMonths, daysUntil, formatDate, shiftDays, toISODate } from "@/lib/date-utils";
import { usePersistentState } from "@/lib/usePersistentState";
import type { CardColorKey, CreditCard, Person, ReminderConfig } from "@/types";

type AppState = {
  people: Person[];
  cards: CreditCard[];
};

type PersonForm = {
  name: string;
  email: string;
  reminderDays: string;
  note: string;
};

type CardForm = {
  personId: string;
  nickname: string;
  issuer: string;
  dueDate: string;
  statementAmount: string;
  minimumDue: string;
  reminderDays: string;
  color: CardColorKey;
  autopay: boolean;
  notes: string;
};

const CARD_COLORS: Record<CardColorKey, { label: string; badge: string; pill: string }> = {
  emerald: {
    label: "Emerald",
    badge: "border-emerald-500/40 bg-emerald-500/10 text-emerald-700",
    pill: "bg-gradient-to-r from-emerald-500 to-emerald-400 text-white",
  },
  sky: {
    label: "Sky",
    badge: "border-sky-500/40 bg-sky-500/10 text-sky-700",
    pill: "bg-gradient-to-r from-sky-500 to-cyan-400 text-white",
  },
  violet: {
    label: "Violet",
    badge: "border-violet-500/40 bg-violet-500/10 text-violet-700",
    pill: "bg-gradient-to-r from-violet-500 to-fuchsia-500 text-white",
  },
  orange: {
    label: "Orange",
    badge: "border-orange-500/40 bg-orange-500/10 text-orange-700",
    pill: "bg-gradient-to-r from-orange-500 to-amber-400 text-white",
  },
  slate: {
    label: "Slate",
    badge: "border-slate-500/40 bg-slate-500/10 text-slate-700",
    pill: "bg-gradient-to-r from-slate-600 to-slate-500 text-white",
  },
};

const createDefaultState = (): AppState => {
  const daysFromNow = (days: number) => {
    const base = new Date();
    base.setHours(0, 0, 0, 0);
    base.setDate(base.getDate() + days);
    return toISODate(base);
  };

  return {
    people: [
      {
        id: "person-alex",
        name: "Alex Morgan",
        email: "alex.family@example.com",
        reminderLeadDays: [7, 2],
        note: "Receives push notifications + shared Slack reminders.",
      },
      {
        id: "person-jamie",
        name: "Jamie Chen",
        email: "jamie@example.com",
        reminderLeadDays: [5, 1],
        note: "Prefers SMS the morning the payment is due.",
      },
      {
        id: "person-sam",
        name: "Samuel Ortiz",
        email: "samuel@example.com",
        reminderLeadDays: [10, 3],
        note: "Night shift nurse—remind before 5pm.",
      },
    ],
    cards: [
      {
        id: "card-bluecash",
        personId: "person-alex",
        nickname: "Blue Cash Everyday",
        issuer: "American Express",
        dueDate: daysFromNow(9),
        statementAmount: 620.45,
        minimumDue: 35,
        autopay: false,
        reminderLeadDays: [8, 2],
        color: "sky",
        notes: "Groceries, gas, and daycare.",
      },
      {
        id: "card-sapphire",
        personId: "person-jamie",
        nickname: "Chase Sapphire Preferred",
        issuer: "Chase",
        dueDate: daysFromNow(3),
        statementAmount: 1280.12,
        minimumDue: 50,
        autopay: true,
        reminderLeadDays: [6],
        color: "violet",
        notes: "Travel reimbursements pending payroll.",
      },
      {
        id: "card-apple",
        personId: "person-sam",
        nickname: "Apple Card",
        issuer: "Goldman Sachs",
        dueDate: daysFromNow(14),
        statementAmount: 430.75,
        minimumDue: 430.75,
        autopay: false,
        reminderLeadDays: [13, 1],
        color: "orange",
        notes: "Includes iPhone installment plan.",
      },
    ],
  };
};

const defaultState = createDefaultState();

const parseLeadDays = (input: string) =>
  input
    .split(",")
    .map((item) => Number.parseInt(item.trim(), 10))
    .filter((value) => !Number.isNaN(value) && value >= 0)
    .sort((a, b) => a - b);

const money = (value: number) =>
  new Intl.NumberFormat(undefined, { style: "currency", currency: "USD" }).format(value);

function ReminderBadge({ reminder }: { reminder: ReminderConfig }) {
  const daysAway = daysUntil(reminder.remindOn);
  const urgencyColor =
    daysAway < 0
      ? "bg-rose-500/10 text-rose-700 border border-rose-500/40"
      : daysAway <= 1
        ? "bg-amber-500/10 text-amber-700 border border-amber-500/40"
        : "bg-emerald-500/10 text-emerald-700 border border-emerald-500/30";

  return (
    <div className={`rounded-xl px-4 py-3 ${urgencyColor} transition`}>
      <div className="flex items-center justify-between gap-3 text-sm font-medium">
        <span className="truncate">{reminder.cardNickname}</span>
        <span className="text-xs uppercase tracking-wide opacity-75">
          {daysAway < 0 ? `Missed by ${Math.abs(daysAway)}d` : `In ${daysAway}d`}
        </span>
      </div>
      <div className="mt-1 text-xs text-foreground/75">
        Remind <strong>{reminder.personName}</strong> on {formatDate(reminder.remindOn)} (due{" "}
        {formatDate(reminder.dueDate)})
      </div>
    </div>
  );
}

function StatusPill({ card }: { card: CreditCard & { personName: string } }) {
  const daysAway = daysUntil(card.dueDate);

  let label = "";
  let color = "";
  if (daysAway < 0) {
    label = `Overdue by ${Math.abs(daysAway)} day${Math.abs(daysAway) === 1 ? "" : "s"}`;
    color = "bg-rose-500/10 text-rose-700 border border-rose-500/30";
  } else if (daysAway === 0) {
    label = "Due today";
    color = "bg-amber-500/10 text-amber-700 border border-amber-500/30";
  } else if (daysAway <= 3) {
    label = `Due in ${daysAway} day${daysAway === 1 ? "" : "s"}`;
    color = "bg-orange-500/10 text-orange-700 border border-orange-500/30";
  } else {
    label = `Due in ${daysAway} day${daysAway === 1 ? "" : "s"}`;
    color = "bg-emerald-500/10 text-emerald-700 border border-emerald-500/30";
  }

  return (
    <span className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${color}`}>
      {label}
    </span>
  );
}

const numberFromString = (value: string, fallback = 0) => {
  const parsed = Number.parseFloat(value);
  return Number.isNaN(parsed) ? fallback : parsed;
};

const COLOR_CHOICES: { value: CardColorKey; label: string }[] = Object.entries(CARD_COLORS).map(
  ([value, { label }]) => ({ value: value as CardColorKey, label }),
);

export default function Home() {
  const [state, setState] = usePersistentState<AppState>("bill-reminder-data-v1", defaultState);
  const [personForm, setPersonForm] = useState<PersonForm>({
    name: "",
    email: "",
    reminderDays: "7,2",
    note: "",
  });
  const [cardForm, setCardForm] = useState<CardForm>({
    personId: state.people[0]?.id ?? "",
    nickname: "",
    issuer: "",
    dueDate: "",
    statementAmount: "",
    minimumDue: "",
    reminderDays: "",
    color: "emerald",
    autopay: false,
    notes: "",
  });

  const peopleById = useMemo(() => {
    const map = new Map<string, Person>();
    state.people.forEach((person) => map.set(person.id, person));
    return map;
  }, [state.people]);

  const reminders = useMemo(() => {
    const entries: ReminderConfig[] = [];
    for (const card of state.cards) {
      const person = peopleById.get(card.personId);
      if (!person) continue;
      const leadTimes = Array.from(
        new Set([...person.reminderLeadDays, ...card.reminderLeadDays]),
      ).sort((a, b) => a - b);

      for (const lead of leadTimes) {
        const remindOn = shiftDays(card.dueDate, -lead);
        entries.push({
          personId: person.id,
          personName: person.name,
          cardId: card.id,
          cardNickname: card.nickname,
          remindOn: toISODate(remindOn),
          dueDate: card.dueDate,
          daysBefore: lead,
          isAutopay: card.autopay,
        });
      }
    }

    return entries
      .filter((reminder) => daysUntil(reminder.remindOn) <= 21)
      .sort(
        (a, b) =>
          new Date(a.remindOn).getTime() - new Date(b.remindOn).getTime() ||
          a.personName.localeCompare(b.personName),
      );
  }, [peopleById, state.cards]);

  const insights = useMemo(() => {
    const totals = {
      dueThisWeek: 0,
      dueOverdue: 0,
      autopayCount: 0,
      manualCount: 0,
      highestUpcoming: undefined as CreditCard & { personName: string } | undefined,
      manualTotal: 0,
    };

    for (const card of state.cards) {
      const person = peopleById.get(card.personId);
      if (!person) continue;

      const days = daysUntil(card.dueDate);
      if (days <= 7 && days >= 0) {
        totals.dueThisWeek += card.statementAmount;
      }
      if (days < 0) {
        totals.dueOverdue += card.statementAmount;
      }
      if (card.autopay) {
        totals.autopayCount += 1;
      } else {
        totals.manualCount += 1;
        totals.manualTotal += card.statementAmount;
      }
      if (
        !totals.highestUpcoming ||
        card.statementAmount > totals.highestUpcoming.statementAmount
      ) {
        totals.highestUpcoming = { ...card, personName: person.name };
      }
    }

    return totals;
  }, [peopleById, state.cards]);

  const upNext = useMemo(() => {
    return state.cards
      .map((card) => {
        const person = peopleById.get(card.personId);
        if (!person) return undefined;
        return {
          ...card,
          personName: person.name,
        };
      })
      .filter(Boolean)
      .sort((a, b) => new Date(a!.dueDate).getTime() - new Date(b!.dueDate).getTime())
      .slice(0, 5) as (CreditCard & { personName: string })[];
  }, [peopleById, state.cards]);

  const handleAddPerson = () => {
    if (!personForm.name.trim()) return;
    const newPersonId = crypto.randomUUID();
    setState((prev) => ({
      ...prev,
      people: [
        ...prev.people,
        {
          id: newPersonId,
          name: personForm.name.trim(),
          email: personForm.email.trim() || undefined,
          reminderLeadDays: parseLeadDays(personForm.reminderDays),
          note: personForm.note.trim() || undefined,
        },
      ],
    }));
    setPersonForm({ name: "", email: "", reminderDays: "5,2", note: "" });
    setCardForm((prev) => ({
      ...prev,
      personId: prev.personId || newPersonId,
    }));
  };

  const handleAddCard = () => {
    if (!cardForm.personId || !cardForm.nickname.trim() || !cardForm.dueDate) return;
    const dueDateISO = toISODate(new Date(cardForm.dueDate));
    const reminderLeadDays = parseLeadDays(cardForm.reminderDays);

    setState((prev) => ({
      ...prev,
      cards: [
        ...prev.cards,
        {
          id: crypto.randomUUID(),
          personId: cardForm.personId,
          nickname: cardForm.nickname.trim(),
          issuer: cardForm.issuer.trim() || "Custom Card",
          dueDate: dueDateISO,
          statementAmount: Number(numberFromString(cardForm.statementAmount, 0).toFixed(2)),
          minimumDue: Number(numberFromString(cardForm.minimumDue || cardForm.statementAmount, 0).toFixed(2)),
          autopay: cardForm.autopay,
          reminderLeadDays: reminderLeadDays.length > 0 ? reminderLeadDays : [3],
          color: cardForm.color,
          notes: cardForm.notes.trim() || undefined,
        },
      ],
    }));

    setCardForm({
      personId: cardForm.personId,
      nickname: "",
      issuer: "",
      dueDate: "",
      statementAmount: "",
      minimumDue: "",
      reminderDays: "",
      color: cardForm.color,
      autopay: cardForm.autopay,
      notes: "",
    });
  };

  const handleDeleteCard = (id: string) => {
    setState((prev) => ({
      ...prev,
      cards: prev.cards.filter((card) => card.id !== id),
    }));
  };

  const handleDeletePerson = (id: string) => {
    setState((prev) => ({
      people: prev.people.filter((person) => person.id !== id),
      cards: prev.cards.filter((card) => card.personId !== id),
    }));
  };

  const handleMarkPaid = (id: string) => {
    setState((prev) => ({
      ...prev,
      cards: prev.cards.map((card) =>
        card.id === id ? { ...card, dueDate: toISODate(addMonths(card.dueDate, 1)) } : card,
      ),
    }));
  };

  const handleDueDateChange = (id: string, value: string) => {
    if (!value) return;
    setState((prev) => ({
      ...prev,
      cards: prev.cards.map((card) =>
        card.id === id ? { ...card, dueDate: toISODate(new Date(value)) } : card,
      ),
    }));
  };

  const handleToggleAutopay = (id: string) => {
    setState((prev) => ({
      ...prev,
      cards: prev.cards.map((card) =>
        card.id === id ? { ...card, autopay: !card.autopay } : card,
      ),
    }));
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-900 via-slate-950 to-slate-900 text-foreground">
      <div className="mx-auto flex max-w-6xl flex-col gap-10 px-4 pb-16 pt-14 md:px-8">
        <header className="rounded-3xl border border-white/10 bg-white/5 p-8 shadow-2xl shadow-slate-900/30 backdrop-blur">
          <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="text-sm uppercase tracking-[0.3em] text-white/60">
                Household finance command center
              </p>
              <h1 className="mt-3 text-4xl font-semibold tracking-tight text-white md:text-5xl">
                Credit Card Bill Reminders for Every Teammate
              </h1>
              <p className="mt-4 max-w-2xl text-base text-white/70 md:text-lg">
                Coordinate due dates, automate reminder cadences, and mark payments complete. Built
                for families, roommates, and small teams who pay smarter together.
              </p>
            </div>
            <div className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-white/10 px-5 py-4 text-sm font-medium text-white/80">
              <div className="flex items-center justify-between gap-6">
                <span>Cards tracked</span>
                <strong className="text-lg text-white">{state.cards.length}</strong>
              </div>
              <div className="flex items-center justify-between gap-6">
                <span>People onboarded</span>
                <strong className="text-lg text-white">{state.people.length}</strong>
              </div>
              <div className="flex items-center justify-between gap-6">
                <span>Manual pay</span>
                <strong className="text-lg text-white">{insights.manualCount}</strong>
              </div>
            </div>
          </div>
        </header>

        <section className="grid gap-6 lg:grid-cols-5">
          <div className="lg:col-span-3 flex flex-col gap-6">
            <div className="rounded-3xl border border-white/10 bg-white/5 p-6 backdrop-blur">
              <h2 className="text-xl font-semibold text-white">Upcoming spotlight</h2>
              <p className="mt-1 text-sm text-white/60">
                Sort cards by due date to prep who pays first. Mark paid when the statement clears.
              </p>
              <div className="mt-5 flex flex-col gap-4">
                {upNext.map((card) => (
                  <article
                    key={card.id}
                    className="flex flex-col gap-4 rounded-2xl border border-white/10 bg-slate-950/60 p-5 shadow-inner shadow-black/40"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3">
                        <span
                          className={`inline-flex h-10 w-10 items-center justify-center rounded-full text-sm font-semibold uppercase tracking-wide ${CARD_COLORS[card.color ?? "emerald"].pill}`}
                        >
                          {card.nickname.slice(0, 2)}
                        </span>
                        <div>
                          <h3 className="text-lg font-semibold text-white">{card.nickname}</h3>
                          <p className="text-xs text-white/70">{card.issuer}</p>
                        </div>
                      </div>
                      <StatusPill card={card} />
                    </div>

                    <div className="grid gap-4 rounded-2xl border border-white/5 bg-white/[0.02] p-4 text-sm text-white/80 sm:grid-cols-4">
                      <div>
                        <p className="text-xs uppercase tracking-wide text-white/40">Owner</p>
                        <p className="mt-1 font-medium text-white">{card.personName}</p>
                      </div>
                      <div>
                        <p className="text-xs uppercase tracking-wide text-white/40">Statement</p>
                        <p className="mt-1 font-semibold text-white">{money(card.statementAmount)}</p>
                      </div>
                      <div>
                        <p className="text-xs uppercase tracking-wide text-white/40">Minimum due</p>
                        <p className="mt-1 font-semibold text-white">
                          {money(card.minimumDue || card.statementAmount)}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs uppercase tracking-wide text-white/40">Due date</p>
                        <input
                          className="mt-1 w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-white focus:border-emerald-400 focus:outline-none"
                          type="date"
                          value={new Date(card.dueDate).toISOString().slice(0, 10)}
                          onChange={(event) => handleDueDateChange(card.id, event.target.value)}
                        />
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-xs font-medium text-white/80">
                      <span className={`inline-flex items-center rounded-full border px-3 py-1 ${CARD_COLORS[card.color ?? "emerald"].badge}`}>
                        Reminder in{" "}
                        {card.reminderLeadDays.length > 0
                          ? `${card.reminderLeadDays.join(", ")}d`
                          : "default cadence"}
                      </span>
                      <span
                        className={`inline-flex items-center rounded-full border px-3 py-1 ${
                          card.autopay
                            ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-400"
                            : "border-amber-500/40 bg-amber-500/10 text-amber-400"
                        }`}
                      >
                        {card.autopay ? "Autopay active" : "Manual payment"}
                      </span>
                      {card.notes ? (
                        <span className="inline-flex items-center rounded-full border border-white/10 bg-white/10 px-3 py-1 text-white/70">
                          {card.notes}
                        </span>
                      ) : null}
                    </div>

                    <div className="flex flex-wrap gap-3">
                      <button
                        onClick={() => handleMarkPaid(card.id)}
                        className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500/90 px-4 py-2 text-sm font-semibold text-emerald-950 transition hover:bg-emerald-400"
                      >
                        Mark cycle paid
                      </button>
                      <button
                        onClick={() => handleToggleAutopay(card.id)}
                        className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/10 px-4 py-2 text-sm font-semibold text-white transition hover:border-emerald-400/40 hover:text-emerald-200"
                      >
                        Toggle autopay
                      </button>
                      <button
                        onClick={() => handleDeleteCard(card.id)}
                        className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/5 px-4 py-2 text-sm font-semibold text-white/70 transition hover:border-rose-500/50 hover:text-rose-200"
                      >
                        Remove card
                      </button>
                    </div>
                  </article>
                ))}
                {upNext.length === 0 ? (
                  <p className="rounded-2xl border border-white/10 bg-white/5 p-6 text-sm text-white/70">
                    Add a credit card to start coordinating reminders.
                  </p>
                ) : null}
              </div>
            </div>

            <div className="rounded-3xl border border-white/10 bg-white/5 p-6">
              <h2 className="text-xl font-semibold text-white">Reminders queue (next 3 weeks)</h2>
              <p className="mt-1 text-sm text-white/60">
                Highest priority first. Pull into Slack, email, or your shared task tracker.
              </p>
              <div className="mt-5 grid gap-4 md:grid-cols-2">
                {reminders.length > 0 ? (
                  reminders.map((reminder) => (
                    <ReminderBadge key={`${reminder.cardId}-${reminder.daysBefore}`} reminder={reminder} />
                  ))
                ) : (
                  <p className="rounded-2xl border border-white/10 bg-white/5 p-6 text-white/70">
                    No reminders in range. Update due dates to populate timelines.
                  </p>
                )}
              </div>
            </div>
          </div>

          <aside className="flex flex-col gap-6 lg:col-span-2">
            <div className="rounded-3xl border border-emerald-500/40 bg-emerald-500/10 p-6 text-sm text-emerald-100">
              <h2 className="text-lg font-semibold text-emerald-50">Insights</h2>
              <div className="mt-4 flex flex-col gap-4">
                <div className="flex items-center justify-between">
                  <span>Due within 7 days</span>
                  <strong>{money(insights.dueThisWeek)}</strong>
                </div>
                <div className="flex items-center justify-between">
                  <span>Manual payment load</span>
                  <strong>{money(insights.manualTotal)}</strong>
                </div>
                <div className="flex items-center justify-between">
                  <span>Overdue exposure</span>
                  <strong>{money(insights.dueOverdue)}</strong>
                </div>
                {insights.highestUpcoming ? (
                  <div className="rounded-2xl border border-white/20 bg-white/10 p-4 text-emerald-50">
                    <p className="text-xs uppercase tracking-wide text-white/60">Largest balance</p>
                    <p className="mt-1 text-sm font-semibold">
                      {insights.highestUpcoming.nickname} — {money(insights.highestUpcoming.statementAmount)}
                    </p>
                    <p className="text-xs text-white/70">
                      Owner: {insights.highestUpcoming.personName} • due{" "}
                      {formatDate(insights.highestUpcoming.dueDate)}
                    </p>
                  </div>
                ) : null}
              </div>
            </div>

            <div className="rounded-3xl border border-white/10 bg-white/5 p-6">
              <h2 className="text-lg font-semibold text-white">Add a person</h2>
              <div className="mt-4 flex flex-col gap-3">
                <label className="text-xs uppercase tracking-wide text-white/50">
                  Full name
                  <input
                    className="mt-2 w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white focus:border-emerald-400 focus:outline-none"
                    value={personForm.name}
                    onChange={(event) => setPersonForm((prev) => ({ ...prev, name: event.target.value }))}
                    placeholder="Ex: Taylor Jordan"
                  />
                </label>
                <label className="text-xs uppercase tracking-wide text-white/50">
                  Email (optional)
                  <input
                    className="mt-2 w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white focus:border-emerald-400 focus:outline-none"
                    value={personForm.email}
                    onChange={(event) => setPersonForm((prev) => ({ ...prev, email: event.target.value }))}
                    placeholder="finance@sharedhome.com"
                  />
                </label>
                <label className="text-xs uppercase tracking-wide text-white/50">
                  Reminder cadence (days before due)
                  <input
                    className="mt-2 w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white focus:border-emerald-400 focus:outline-none"
                    value={personForm.reminderDays}
                    onChange={(event) =>
                      setPersonForm((prev) => ({
                        ...prev,
                        reminderDays: event.target.value,
                      }))
                    }
                    placeholder="7,2"
                  />
                </label>
                <label className="text-xs uppercase tracking-wide text-white/50">
                  Personal note
                  <textarea
                    className="mt-2 w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white focus:border-emerald-400 focus:outline-none"
                    value={personForm.note}
                    onChange={(event) => setPersonForm((prev) => ({ ...prev, note: event.target.value }))}
                    placeholder="Preferred channel or context"
                    rows={3}
                  />
                </label>
                <button
                  onClick={handleAddPerson}
                  className="mt-2 rounded-xl bg-emerald-400 px-4 py-2 text-sm font-semibold text-emerald-950 transition hover:bg-emerald-300"
                >
                  Save person
                </button>
              </div>
            </div>

            <div className="rounded-3xl border border-white/10 bg-white/5 p-6">
              <h2 className="text-lg font-semibold text-white">Add a credit card</h2>
              <div className="mt-4 flex flex-col gap-3">
                <label className="text-xs uppercase tracking-wide text-white/50">
                  Owner
                  <select
                    className="mt-2 w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white focus:border-emerald-400 focus:outline-none"
                    value={cardForm.personId}
                    onChange={(event) =>
                      setCardForm((prev) => ({
                        ...prev,
                        personId: event.target.value,
                      }))
                    }
                  >
                    <option value="">Select person</option>
                    {state.people.map((person) => (
                      <option key={person.id} value={person.id}>
                        {person.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-xs uppercase tracking-wide text-white/50">
                  Card nickname
                  <input
                    className="mt-2 w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white focus:border-emerald-400 focus:outline-none"
                    value={cardForm.nickname}
                    onChange={(event) =>
                      setCardForm((prev) => ({
                        ...prev,
                        nickname: event.target.value,
                      }))
                    }
                    placeholder="Southwest Rapid Rewards"
                  />
                </label>
                <label className="text-xs uppercase tracking-wide text-white/50">
                  Issuer
                  <input
                    className="mt-2 w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white focus:border-emerald-400 focus:outline-none"
                    value={cardForm.issuer}
                    onChange={(event) =>
                      setCardForm((prev) => ({
                        ...prev,
                        issuer: event.target.value,
                      }))
                    }
                    placeholder="Chase"
                  />
                </label>
                <label className="text-xs uppercase tracking-wide text-white/50">
                  Due date
                  <input
                    className="mt-2 w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white focus:border-emerald-400 focus:outline-none"
                    type="date"
                    value={cardForm.dueDate}
                    onChange={(event) =>
                      setCardForm((prev) => ({
                        ...prev,
                        dueDate: event.target.value,
                      }))
                    }
                  />
                </label>
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="text-xs uppercase tracking-wide text-white/50">
                    Statement amount
                    <input
                      className="mt-2 w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white focus:border-emerald-400 focus:outline-none"
                      value={cardForm.statementAmount}
                      onChange={(event) =>
                        setCardForm((prev) => ({
                          ...prev,
                          statementAmount: event.target.value,
                        }))
                      }
                      placeholder="1290.25"
                    />
                  </label>
                  <label className="text-xs uppercase tracking-wide text-white/50">
                    Minimum due
                    <input
                      className="mt-2 w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white focus:border-emerald-400 focus:outline-none"
                      value={cardForm.minimumDue}
                      onChange={(event) =>
                        setCardForm((prev) => ({
                          ...prev,
                          minimumDue: event.target.value,
                        }))
                      }
                      placeholder="35"
                    />
                  </label>
                </div>
                <label className="text-xs uppercase tracking-wide text-white/50">
                  Reminder cadence (optional)
                  <input
                    className="mt-2 w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white focus:border-emerald-400 focus:outline-none"
                    value={cardForm.reminderDays}
                    onChange={(event) =>
                      setCardForm((prev) => ({
                        ...prev,
                        reminderDays: event.target.value,
                      }))
                    }
                    placeholder="10,2"
                  />
                </label>
                <label className="text-xs uppercase tracking-wide text-white/50">
                  Card color
                  <div className="mt-2 grid grid-cols-5 gap-2">
                    {COLOR_CHOICES.map((choice) => (
                      <button
                        key={choice.value}
                        type="button"
                        className={`flex h-10 items-center justify-center rounded-xl border text-xs font-semibold transition ${
                          cardForm.color === choice.value
                            ? "border-emerald-400 bg-emerald-500/10 text-emerald-100"
                            : "border-white/10 bg-white/5 text-white/60 hover:border-white/30 hover:text-white"
                        }`}
                        onClick={() =>
                          setCardForm((prev) => ({
                            ...prev,
                            color: choice.value,
                          }))
                        }
                      >
                        {choice.label}
                      </button>
                    ))}
                  </div>
                </label>
                <label className="flex items-center gap-3 text-xs font-semibold uppercase tracking-wide text-white/60">
                  <input
                    type="checkbox"
                    checked={cardForm.autopay}
                    onChange={(event) =>
                      setCardForm((prev) => ({
                        ...prev,
                        autopay: event.target.checked,
                      }))
                    }
                    className="h-4 w-4 rounded border-white/30 bg-white/10 accent-emerald-400"
                  />
                  Autopay enabled
                </label>
                <label className="text-xs uppercase tracking-wide text-white/50">
                  Notes
                  <textarea
                    className="mt-2 w-full rounded-lg border border-white/10 bg-white/5 px-3 py-2 text-sm text-white focus:border-emerald-400 focus:outline-none"
                    value={cardForm.notes}
                    onChange={(event) =>
                      setCardForm((prev) => ({
                        ...prev,
                        notes: event.target.value,
                      }))
                    }
                    placeholder="Reimbursement, shared cost split, etc."
                    rows={3}
                  />
                </label>
                <button
                  onClick={handleAddCard}
                  className="mt-2 rounded-xl bg-white px-4 py-2 text-sm font-semibold text-slate-900 transition hover:bg-emerald-200"
                >
                  Save card
                </button>
              </div>
            </div>

            <div className="rounded-3xl border border-white/10 bg-white/5 p-6">
              <h2 className="text-lg font-semibold text-white">People roster</h2>
              <div className="mt-4 flex flex-col gap-4 text-sm text-white/80">
                {state.people.map((person) => {
                  const cards = state.cards.filter((card) => card.personId === person.id);
                  return (
                    <div
                      key={person.id}
                      className="rounded-2xl border border-white/10 bg-white/5 p-4 shadow-inner shadow-black/20"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <p className="text-base font-semibold text-white">{person.name}</p>
                          {person.email ? (
                            <p className="text-xs uppercase tracking-wide text-white/50">{person.email}</p>
                          ) : null}
                        </div>
                        <button
                          onClick={() => handleDeletePerson(person.id)}
                          className="rounded-lg border border-white/10 bg-white/5 px-3 py-1 text-xs font-semibold text-white/60 transition hover:border-rose-500/40 hover:text-rose-200"
                        >
                          Remove
                        </button>
                      </div>
                      <p className="mt-2 text-xs text-white/70">
                        Default reminders: {person.reminderLeadDays.join(", ")} days ahead
                      </p>
                      {person.note ? (
                        <p className="mt-2 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs text-white/70">
                          {person.note}
                        </p>
                      ) : null}
                      <div className="mt-3 flex flex-wrap gap-2 text-xs text-white/60">
                        {cards.length > 0 ? (
                          cards.map((card) => (
                            <span
                              key={card.id}
                              className={`inline-flex items-center rounded-full border px-3 py-1 ${CARD_COLORS[card.color ?? "emerald"].badge}`}
                            >
                              {card.nickname} • due {formatDate(card.dueDate)}
                            </span>
                          ))
                        ) : (
                          <span className="rounded-full border border-dashed border-white/20 px-3 py-1">
                            No cards yet
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
                {state.people.length === 0 ? (
                  <p className="rounded-2xl border border-white/10 bg-white/5 p-5 text-white/70">
                    Add your first person to start personalizing reminder cadences.
                  </p>
                ) : null}
              </div>
            </div>
          </aside>
        </section>
      </div>
    </div>
  );
}
