import type { Locale } from '@smartdine/contracts';

export const emailKinds = [
  'confirmed',
  'cancelled',
  'reminder',
  'lost',
  'offered',
] as const;
export type EmailKind = (typeof emailKinds)[number];

export interface EmailFacts {
  restaurant: string;
  /** What is left of a paid deposit's story, already in the reader's words. */
  deposit: { amount: string; isReturned: boolean } | null;
  /** Until when an offered table is held. */
  offeredUntil: string;
}

interface Text {
  subject: string;
  paragraphs: string[];
  button: string | null;
}

interface Words {
  when: string;
  guests: string;
  table: string;
  address: string;
  phone: string;
  footer: string;
  write: Record<EmailKind, (facts: EmailFacts) => Text>;
}

export const words: Record<Locale, Words> = {
  en: {
    when: 'When',
    guests: 'Guests',
    table: 'Table',
    address: 'Address',
    phone: 'Phone',
    footer:
      'SmartDine is a portfolio project. The restaurant is made up, and payments run in test mode, so no real money moves.',
    write: {
      confirmed: ({ restaurant, deposit }) => ({
        subject: `Your table at ${restaurant} is reserved`,
        paragraphs: [
          'Your reservation is confirmed. The calendar file is attached.',
          ...(deposit
            ? [
                `You paid a deposit of ${deposit.amount}. It comes off your bill, and you get it back if you cancel at least 24 hours before.`,
              ]
            : []),
        ],
        button: 'View or cancel',
      }),
      cancelled: ({ restaurant, deposit }) => ({
        subject: `Your reservation at ${restaurant} is canceled`,
        paragraphs: [
          'Your reservation is canceled, and the table is free for others.',
          ...(deposit
            ? [
                deposit.isReturned
                  ? `Your deposit of ${deposit.amount} is on its way back to your card. Banks usually need 5 to 10 days.`
                  : `The restaurant keeps the deposit of ${deposit.amount}, because less than 24 hours were left.`,
              ]
            : []),
        ],
        button: null,
      }),
      reminder: ({ restaurant }) => ({
        subject: `Tomorrow: your table at ${restaurant}`,
        paragraphs: [
          'Your reservation is coming up. If your plans have changed, please cancel so that someone else can have the table.',
        ],
        button: 'View or cancel',
      }),
      lost: ({ restaurant, deposit }) => ({
        subject: `Your table at ${restaurant} could not be reserved`,
        paragraphs: [
          'Your payment went through after the table was no longer held for you, so there is no reservation.',
          ...(deposit
            ? [
                `Your deposit of ${deposit.amount} is on its way back to your card. Banks usually need 5 to 10 days.`,
              ]
            : []),
        ],
        button: null,
      }),
      offered: ({ restaurant, offeredUntil }) => ({
        subject: `A table is free at ${restaurant}`,
        paragraphs: [
          `You are on the waitlist, and a table is now free. We hold it for you until ${offeredUntil}. After that, the next guest gets it.`,
        ],
        button: 'See the table',
      }),
    },
  },
  hu: {
    when: 'Időpont',
    guests: 'Vendégek',
    table: 'Asztal',
    address: 'Cím',
    phone: 'Telefon',
    footer:
      'A SmartDine portfólióprojekt. Az étterem kitalált, a fizetés pedig teszt módban működik, így valódi pénz nem mozog.',
    write: {
      confirmed: ({ restaurant, deposit }) => ({
        subject: `Lefoglaltuk az asztalodat: ${restaurant}`,
        paragraphs: [
          'A foglalásod megerősítve. A naptárfájlt csatoltuk.',
          ...(deposit
            ? [
                `${deposit.amount} előleget fizettél. Ezt levonjuk a számládból, és visszakapod, ha legalább 24 órával előtte lemondod a foglalást.`,
              ]
            : []),
        ],
        button: 'Megnézem vagy lemondom',
      }),
      cancelled: ({ restaurant, deposit }) => ({
        subject: `Lemondtad a foglalásodat: ${restaurant}`,
        paragraphs: [
          'A foglalásodat töröltük, az asztalt más is lefoglalhatja.',
          ...(deposit
            ? [
                deposit.isReturned
                  ? `A(z) ${deposit.amount} előleget visszaküldjük a kártyádra. Ez a banktól függően általában 5–10 nap.`
                  : `A(z) ${deposit.amount} előleg az étteremé marad, mert már kevesebb mint 24 óra volt hátra.`,
              ]
            : []),
        ],
        button: null,
      }),
      reminder: ({ restaurant }) => ({
        subject: `Holnap várunk: ${restaurant}`,
        paragraphs: [
          'Közeleg a foglalásod. Ha közbejött valami, kérjük, mondd le, hogy másé lehessen az asztal.',
        ],
        button: 'Megnézem vagy lemondom',
      }),
      lost: ({ restaurant, deposit }) => ({
        subject: `Nem sikerült lefoglalni az asztalt: ${restaurant}`,
        paragraphs: [
          'A fizetésed akkor érkezett meg, amikor az asztalt már nem tartottuk neked, ezért nem jött létre foglalás.',
          ...(deposit
            ? [
                `A(z) ${deposit.amount} előleget visszaküldjük a kártyádra. Ez a banktól függően általában 5–10 nap.`,
              ]
            : []),
        ],
        button: null,
      }),
      offered: ({ restaurant, offeredUntil }) => ({
        subject: `Felszabadult egy asztal: ${restaurant}`,
        paragraphs: [
          `Várólistán vagy, és most felszabadult egy asztal. ${offeredUntil}-ig tartjuk neked, utána a következő vendég kapja meg.`,
        ],
        button: 'Megnézem az asztalt',
      }),
    },
  },
};
