export type Person = {
  id: string;
  name: string;
  email?: string;
  reminderLeadDays: number[];
  note?: string;
};

export type CardColorKey = "emerald" | "sky" | "violet" | "orange" | "slate";

export type CreditCard = {
  id: string;
  personId: string;
  nickname: string;
  issuer: string;
  dueDate: string;
  statementAmount: number;
  minimumDue: number;
  autopay: boolean;
  reminderLeadDays: number[];
  color?: CardColorKey;
  notes?: string;
};

export type ReminderConfig = {
  personId: string;
  personName: string;
  cardId: string;
  cardNickname: string;
  remindOn: string;
  dueDate: string;
  daysBefore: number;
  isAutopay: boolean;
};
